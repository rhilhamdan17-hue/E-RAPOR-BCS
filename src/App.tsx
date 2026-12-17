import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  ChevronDown,
  ClipboardList,
  Compass,
  DatabaseBackup,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Printer,
  ScrollText,
  Search,
  Settings,
  TableProperties,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  clearDriveAccessToken,
  signInWithGoogleAndCacheToken,
} from './lib/firebase';
import { useActionFeedback } from './context/ActionFeedbackContext';
import { AuthPortal, PortalRoleMode } from './components/AuthPortal';
import { OverviewTab } from './components/OverviewTab';
import { AdminProgressTab } from './components/AdminProgressTab';
import { GradeInputTab } from './components/GradeInputTab';
import { StudentsTab } from './components/StudentsTab';
import { ClassesTab } from './components/ClassesTab';
import { SubjectsTab } from './components/SubjectsTab';
import { CpTpTab } from './components/CpTpTab';
import { AttendanceExtraTab, HomeroomMetaBatchItem } from './components/AttendanceExtraTab';
import { ExtracurricularTab } from './components/ExtracurricularTab';
import { KokurikulerTab } from './components/KokurikulerTab';
import { LedgerTab } from './components/LedgerTab';
import { IjazahTab } from './components/IjazahTab';
import { PrintReportTab } from './components/PrintReportTab';
import { CoverPrintTab } from './components/CoverPrintTab';
import { SettingsTab } from './components/SettingsTab';
import { BackupFileShape, BackupTab } from './components/BackupTab';
import { TeachersTab } from './components/TeachersTab';
import { AlumniTab } from './components/AlumniTab';
import { ClassPromotionModal } from './components/ClassPromotionModal';
import { AccountProfileModal, UserAvatarBadge } from './components/AccountProfileModal';
import {
  Alumni,
  Grade,
  LearningCompetency,
  PromoteStudentsRequest,
  PromoteStudentsResponse,
  SchoolSettings,
  Student,
  Subject,
  WorkspaceData,
} from './types/rapor';

type TabKey =
  | 'overview'
  | 'progress'
  | 'grades'
  | 'classes'
  | 'students'
  | 'alumni'
  | 'subjects'
  | 'cptp'
  | 'attendance'
  | 'extracurriculars'
  | 'kokurikuler'
  | 'ledger'
  | 'ijazah'
  | 'cover'
  | 'print'
  | 'teachers'
  | 'backup'
  | 'settings';

export default function App() {
  const { runWithFeedback } = useActionFeedback();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [selectedPrintStudentId, setSelectedPrintStudentId] = useState<number>(0);
  const [selectedCpTpSubjectId, setSelectedCpTpSubjectId] = useState<number>(0);
  const [selectedGradeClassId, setSelectedGradeClassId] = useState<number>(0);
  const [selectedGradeSubjectId, setSelectedGradeSubjectId] = useState<number>(0);
  const [requestedRoleView, setRequestedRoleView] = useState<PortalRoleMode | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showPromotionModal, setShowPromotionModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}): Promise<T> => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Sesi tidak ditemukan. Silakan masuk kembali.');
      }
      const idToken = await currentUser.getIdToken();
      const res = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
          ...(options.headers || {}),
        },
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          const snippet = rawText.replace(/\s+/g, ' ').trim().slice(0, 120);
          throw new Error(
            res.ok
              ? 'Respon server tidak valid.'
              : `Server bermasalah (HTTP ${res.status}): ${snippet || 'Respons kosong'}`
          );
        }
      }
      if (!res.ok) {
        throw new Error(
          typeof data.error === 'string' ? data.error : 'Permintaan ke server gagal.'
        );
      }
      return data as T;
    },
    []
  );

  const loadWorkspace = useCallback(
    async (showFeedback = false) => {
      setWorkspaceLoading(true);
      setWorkspaceError(null);
      try {
        const exec = async () => {
          const data = await apiFetch<WorkspaceData>('/api/workspace');
          setWorkspace(data);
          if (data.students.length > 0) {
            setSelectedPrintStudentId((prev) =>
              data.students.some((s) => s.id === prev) ? prev : data.students[0].id
            );
          }
          return data;
        };
        if (showFeedback) {
          await runWithFeedback(
            'Memuat ulang data sekolah...',
            'Data sekolah berhasil dimuat ulang.',
            exec
          );
        } else {
          await exec();
        }
      } catch (err: unknown) {
        setWorkspaceError(
          err instanceof Error ? err.message : 'Gagal memuat data workspace.'
        );
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [apiFetch, runWithFeedback]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        loadWorkspace();
      } else {
        setWorkspace(null);
      }
    });
    return () => unsub();
  }, [loadWorkspace]);

  const handleGoogleLogin = async (portalRole: PortalRoleMode = 'admin') => {
    setAuthLoading(true);
    setAuthError(null);
    setRequestedRoleView(portalRole);
    try {
      await runWithFeedback('Masuk dengan akun Google...', 'Berhasil masuk ke portal.', async () => {
        await signInWithGoogleAndCacheToken();
      });
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Pastikan pop-up browser diizinkan.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await runWithFeedback('Keluar dari sesi...', 'Berhasil keluar dari aplikasi.', async () => {
      clearDriveAccessToken();
      await signOut(auth);
      setWorkspace(null);
      setRequestedRoleView(null);
      setActiveTab('overview');
    });
  };

  const handleSaveSettings = async (data: Partial<SchoolSettings>) => {
    await runWithFeedback(
      'Menyimpan pengaturan sekolah...',
      'Pengaturan sekolah berhasil disimpan.',
      async () => {
        await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(data) });
        await loadWorkspace();
      }
    );
  };

  const handleCreateStudent = async (data: Partial<Student>) => {
    await runWithFeedback(
      'Menambahkan data murid...',
      'Data murid baru berhasil ditambahkan.',
      async () => {
        await apiFetch('/api/students', { method: 'POST', body: JSON.stringify(data) });
        await loadWorkspace();
      }
    );
  };

  const handleUpdateStudent = async (id: number, data: Partial<Student>) => {
    const isPublishToggle =
      Object.keys(data).length === 1 && typeof data.isPublished === 'boolean';
    await runWithFeedback(
      isPublishToggle ? 'Memperbarui status publikasi portal...' : 'Memperbarui data murid...',
      isPublishToggle
        ? data.isPublished
          ? 'Rapor murid berhasil dipublikasikan ke Portal.'
          : 'Status rapor murid dikembalikan ke Draf.'
        : 'Data murid berhasil diperbarui.',
      async () => {
        await apiFetch(`/api/students/${id}`, { method: 'PUT', body: JSON.stringify(data) });
        await loadWorkspace();
      }
    );
  };

  const handleSaveStudentMetaBatch = async (items: HomeroomMetaBatchItem[]) => {
    await runWithFeedback(
      'Menyimpan absensi & catatan wali kelas...',
      `Data absensi dan catatan wali kelas untuk ${items.length} murid berhasil disimpan.`,
      async () => {
        await apiFetch('/api/students/homeroom-meta-batch', {
          method: 'PUT',
          body: JSON.stringify({ items }),
        });
        await loadWorkspace();
      }
    );
  };

  const handleDeleteStudent = async (id: number) => {
    await runWithFeedback(
      'Menghapus data murid...',
      'Data murid berhasil dihapus.',
      async () => {
        await apiFetch(`/api/students/${id}`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleBatchImport = async (rows: Array<Record<string, string>>) => {
    await runWithFeedback(
      'Mengimpor data murid...',
      `${rows.length} baris data murid berhasil diimpor.`,
      async () => {
        await apiFetch('/api/students/import', { method: 'POST', body: JSON.stringify({ rows }) });
        await loadWorkspace();
      }
    );
  };

  const handleCreateSubject = async (data: Partial<Subject>) => {
    await runWithFeedback(
      'Menambahkan mata pelajaran...',
      'Mata pelajaran baru berhasil ditambahkan.',
      async () => {
        await apiFetch('/api/subjects', { method: 'POST', body: JSON.stringify(data) });
        await loadWorkspace();
      }
    );
  };

  const handleUpdateSubject = async (id: number, data: Partial<Subject>) => {
    await runWithFeedback(
      'Memperbarui mata pelajaran...',
      'Data mata pelajaran berhasil diperbarui.',
      async () => {
        await apiFetch(`/api/subjects/${id}`, { method: 'PUT', body: JSON.stringify(data) });
        await loadWorkspace();
      }
    );
  };

  const handleDeleteSubject = async (id: number) => {
    await runWithFeedback(
      'Menghapus mata pelajaran...',
      'Mata pelajaran berhasil dihapus.',
      async () => {
        await apiFetch(`/api/subjects/${id}`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleSaveGrades = async (items: Grade[]) => {
    await runWithFeedback(
      'Menyimpan nilai rapor...',
      `${items.length} entri nilai rapor berhasil disimpan.`,
      async () => {
        await apiFetch('/api/grades/batch', { method: 'PUT', body: JSON.stringify({ items }) });
        await loadWorkspace();
      }
    );
  };

  const handleCreateActivity = async (payload: {
    name: string;
    coachMemberId: number | null;
    description: string;
    sortOrder: number;
  }) => {
    await runWithFeedback(
      'Menambahkan ekstrakurikuler...',
      'Kegiatan ekstrakurikuler berhasil ditambahkan.',
      async () => {
        await apiFetch('/api/eskul-activities', { method: 'POST', body: JSON.stringify(payload) });
        await loadWorkspace();
      }
    );
  };

  const handleUpdateActivity = async (
    activityId: number,
    payload: {
      name?: string;
      coachMemberId?: number | null;
      description?: string;
      sortOrder?: number;
    }
  ) => {
    await runWithFeedback(
      'Memperbarui ekstrakurikuler...',
      'Data ekstrakurikuler berhasil diperbarui.',
      async () => {
        await apiFetch(`/api/eskul-activities/${activityId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        await loadWorkspace();
      }
    );
  };

  const handleDeleteActivity = async (activityId: number) => {
    await runWithFeedback(
      'Menghapus ekstrakurikuler...',
      'Kegiatan ekstrakurikuler berhasil dihapus.',
      async () => {
        await apiFetch(`/api/eskul-activities/${activityId}`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleSaveActivityEntries = async (
    activityId: number,
    participants: Array<{ studentId: number; predicate: string; description: string }>
  ) => {
    await runWithFeedback(
      'Menyimpan penilaian ekstrakurikuler...',
      'Penilaian ekstrakurikuler berhasil disimpan.',
      async () => {
        await apiFetch(`/api/eskul-activities/${activityId}/entries`, {
          method: 'PUT',
          body: JSON.stringify({ participants }),
        });
        await loadWorkspace();
      }
    );
  };

  const handleSeedKokurikulerDefaults = async () => {
    await runWithFeedback(
      'Melengkapi 3 bentuk kegiatan kokurikuler...',
      '3 bentuk kegiatan kokurikuler berhasil dilengkapi.',
      async () => {
        await apiFetch('/api/kokurikuler-activities/seed-defaults', { method: 'POST' });
        await loadWorkspace();
      }
    );
  };

  const handleCreateKokurikulerActivity = async (payload: {
    activityForm: string;
    name: string;
    coachMemberId: number | null;
    description: string;
    sortOrder: number;
  }) => {
    await runWithFeedback(
      'Menambahkan kegiatan kokurikuler...',
      'Kegiatan kokurikuler berhasil ditambahkan.',
      async () => {
        await apiFetch('/api/kokurikuler-activities', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await loadWorkspace();
      }
    );
  };

  const handleUpdateKokurikulerActivity = async (
    activityId: number,
    payload: {
      activityForm?: string;
      name?: string;
      coachMemberId?: number | null;
      description?: string;
      sortOrder?: number;
    }
  ) => {
    await runWithFeedback(
      'Memperbarui kegiatan kokurikuler...',
      'Data kegiatan kokurikuler berhasil diperbarui.',
      async () => {
        await apiFetch(`/api/kokurikuler-activities/${activityId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        await loadWorkspace();
      }
    );
  };

  const handleDeleteKokurikulerActivity = async (activityId: number) => {
    await runWithFeedback(
      'Menghapus kegiatan kokurikuler...',
      'Kegiatan kokurikuler berhasil dihapus.',
      async () => {
        await apiFetch(`/api/kokurikuler-activities/${activityId}`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleSaveKokurikulerEntries = async (
    activityId: number,
    participants: Array<{
      studentId: number;
      predicate: string;
      description: string;
      activityName?: string;
    }>,
    scopedClassId?: number | null,
    options?: { activityName?: string; replaceOtherForms?: boolean }
  ) => {
    await runWithFeedback(
      'Menyimpan penilaian kokurikuler...',
      'Penilaian kokurikuler berhasil disimpan.',
      async () => {
        await apiFetch(`/api/kokurikuler-activities/${activityId}/entries`, {
          method: 'PUT',
          body: JSON.stringify({
            participants,
            scopedClassId,
            activityName: options?.activityName,
            replaceOtherForms: options?.replaceOtherForms,
          }),
        });
        await loadWorkspace();
      }
    );
  };

  const handleSaveStudentKokurikuler = async (
    studentId: number,
    items: Array<{
      activityId?: number | null;
      activityForm: string;
      activityName: string;
      predicate: string;
      description: string;
    }>
  ) => {
    await runWithFeedback(
      'Menyimpan capaian 3 bentuk kokurikuler murid...',
      'Capaian kokurikuler murid berhasil disimpan.',
      async () => {
        await apiFetch(`/api/students/${studentId}/kokurikuler`, {
          method: 'PUT',
          body: JSON.stringify({ items }),
        });
        await loadWorkspace();
      }
    );
  };

  const handleSaveMember = async (payload: {
    id?: number;
    email: string;
    name: string;
    nip: string;
    signatureUrl?: string;
    isAdmin: boolean;
    homeroomClassIds: number[];
    coachedActivityIds: number[];
    assignments: Array<{ subjectId: number; classId: number }>;
  }) => {
    await runWithFeedback(
      'Menyimpan data guru & penugasan...',
      payload.id ? 'Data guru berhasil diperbarui.' : 'Akun guru berhasil ditambahkan.',
      async () => {
        await apiFetch('/api/members', { method: 'POST', body: JSON.stringify(payload) });
        await loadWorkspace();
      }
    );
  };

  const handleDeleteMember = async (memberId: number) => {
    await runWithFeedback(
      'Menghapus data guru...',
      'Data guru berhasil dihapus.',
      async () => {
        await apiFetch(`/api/members/${memberId}`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleCreateMajor = async (payload: {
    code?: string;
    name: string;
    sortOrder: number;
  }) => {
    await runWithFeedback(
      'Menambahkan konsentrasi keahlian...',
      'Konsentrasi keahlian berhasil ditambahkan.',
      async () => {
        await apiFetch('/api/majors', { method: 'POST', body: JSON.stringify(payload) });
        await loadWorkspace();
      }
    );
  };

  const handleUpdateMajor = async (
    majorId: number,
    payload: { code?: string; name?: string; sortOrder?: number }
  ) => {
    await runWithFeedback(
      'Memperbarui konsentrasi keahlian...',
      'Konsentrasi keahlian berhasil diperbarui.',
      async () => {
        await apiFetch(`/api/majors/${majorId}`, { method: 'PUT', body: JSON.stringify(payload) });
        await loadWorkspace();
      }
    );
  };

  const handleDeleteMajor = async (majorId: number) => {
    await runWithFeedback(
      'Menghapus konsentrasi keahlian...',
      'Konsentrasi keahlian berhasil dihapus.',
      async () => {
        await apiFetch(`/api/majors/${majorId}`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleCreateClass = async (payload: {
    name: string;
    majorId?: number | null;
    major?: string;
    phase: string;
    homeroomMemberId?: number | null;
    sortOrder: number;
  }) => {
    await runWithFeedback(
      'Menambahkan data kelas...',
      'Kelas baru berhasil ditambahkan.',
      async () => {
        await apiFetch('/api/classes', { method: 'POST', body: JSON.stringify(payload) });
        await loadWorkspace();
      }
    );
  };

  const handleUpdateClass = async (
    classId: number,
    payload: {
      name?: string;
      majorId?: number | null;
      major?: string;
      phase?: string;
      homeroomMemberId?: number | null;
      sortOrder?: number;
    }
  ) => {
    await runWithFeedback(
      'Memperbarui data kelas...',
      'Data kelas berhasil diperbarui.',
      async () => {
        await apiFetch(`/api/classes/${classId}`, { method: 'PUT', body: JSON.stringify(payload) });
        await loadWorkspace();
      }
    );
  };

  const handleDeleteClass = async (classId: number) => {
    await runWithFeedback(
      'Menghapus data kelas...',
      'Kelas berhasil dihapus.',
      async () => {
        await apiFetch(`/api/classes/${classId}`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleCreateCp = async (payload: {
    subjectId: number;
    element?: string;
    code: string;
    phase: string;
    description: string;
    sortOrder: number;
  }): Promise<LearningCompetency> => {
    return await runWithFeedback(
      'Menambahkan Capaian Pembelajaran...',
      'Capaian Pembelajaran (CP) berhasil ditambahkan.',
      async () => {
        const created = await apiFetch<LearningCompetency>('/api/cps', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await loadWorkspace();
        return created;
      }
    );
  };

  const handleUpdateCp = async (
    cpId: number,
    payload: {
      element?: string;
      code?: string;
      phase?: string;
      description?: string;
      sortOrder?: number;
    }
  ) => {
    await runWithFeedback(
      'Memperbarui Capaian Pembelajaran...',
      'Capaian Pembelajaran (CP) berhasil diperbarui.',
      async () => {
        await apiFetch(`/api/cps/${cpId}`, { method: 'PUT', body: JSON.stringify(payload) });
        await loadWorkspace();
      }
    );
  };

  const handleDeleteCp = async (cpId: number) => {
    await runWithFeedback(
      'Menghapus Capaian Pembelajaran...',
      'Capaian Pembelajaran (CP) berhasil dihapus.',
      async () => {
        await apiFetch(`/api/cps/${cpId}`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleCreateTp = async (payload: {
    subjectId: number;
    competencyId: number;
    code: string;
    description: string;
    sortOrder: number;
  }) => {
    await runWithFeedback(
      'Menambahkan Tujuan Pembelajaran...',
      'Tujuan Pembelajaran (TP) berhasil ditambahkan.',
      async () => {
        await apiFetch('/api/tps', { method: 'POST', body: JSON.stringify(payload) });
        await loadWorkspace();
      }
    );
  };

  const handleUpdateTp = async (
    tpId: number,
    payload: { code?: string; description?: string; sortOrder?: number }
  ) => {
    await runWithFeedback(
      'Memperbarui Tujuan Pembelajaran...',
      'Tujuan Pembelajaran (TP) berhasil diperbarui.',
      async () => {
        await apiFetch(`/api/tps/${tpId}`, { method: 'PUT', body: JSON.stringify(payload) });
        await loadWorkspace();
      }
    );
  };

  const handleDeleteTp = async (tpId: number) => {
    await runWithFeedback(
      'Menghapus Tujuan Pembelajaran...',
      'Tujuan Pembelajaran (TP) berhasil dihapus.',
      async () => {
        await apiFetch(`/api/tps/${tpId}`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleSeedCpTp = async (subjectId: number) => {
    await runWithFeedback(
      'Membuat template Elemen, CP & TP...',
      'Template Elemen, CP & TP berhasil dibuat.',
      async () => {
        await apiFetch(`/api/subjects/${subjectId}/seed-cptp`, { method: 'POST' });
        await loadWorkspace();
      }
    );
  };

  const handleClearSubjectCpTp = async (subjectId: number) => {
    await runWithFeedback(
      'Mengosongkan Elemen, CP & TP...',
      'Seluruh Elemen, CP & TP mata pelajaran berhasil dikosongkan.',
      async () => {
        await apiFetch(`/api/subjects/${subjectId}/cptp`, { method: 'DELETE' });
        await loadWorkspace();
      }
    );
  };

  const handleOpenCpTpForSubject = (subjectId: number) => {
    setSelectedCpTpSubjectId(subjectId);
    setActiveTab('cptp');
    setMobileMenuOpen(false);
  };

  const handleOpenGradeEditor = (classId: number, subjectId?: number) => {
    setSelectedGradeClassId(classId);
    if (subjectId) setSelectedGradeSubjectId(subjectId);
    setActiveTab('grades');
    setMobileMenuOpen(false);
  };

  const handleOpenStudentReport = (studentId: number) => {
    setSelectedPrintStudentId(studentId);
    setActiveTab('print');
    setMobileMenuOpen(false);
  };

  const handleDownloadBackup = async () => {
    return await runWithFeedback(
      'Menyiapkan file backup (.json)...',
      'File backup berhasil disiapkan dan diunduh.',
      async () => await apiFetch<BackupFileShape>('/api/backup')
    );
  };

  const handleRestoreBackup = async (payload: unknown) => {
    return await runWithFeedback(
      'Memulihkan data backup...',
      'Pemulihan data backup berhasil.',
      async () => {
        const summary = await apiFetch<{
          studentsCount: number;
          subjectsCount: number;
          gradesCount: number;
          extracurricularsCount: number;
          membersCount?: number;
          classesCount?: number;
        }>('/api/restore', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await loadWorkspace();
        return summary;
      }
    );
  };

  const handleSaveSemesterArchive = async (label?: string) => {
    await runWithFeedback(
      'Menyimpan arsip semester ke server...',
      'Arsip backup semester berhasil disimpan.',
      async () => {
        await apiFetch('/api/semester-backups', {
          method: 'POST',
          body: JSON.stringify({ label }),
        });
        await loadWorkspace();
      }
    );
  };

  const handleDownloadSemesterArchive = async (backupId: number) => {
    return await runWithFeedback(
      'Mengunduh arsip semester...',
      'File arsip semester berhasil diunduh.',
      async () =>
        await apiFetch<{
          academicYear: string;
          semester: string;
          label?: string;
          snapshot: BackupFileShape;
        }>(`/api/semester-backups/${backupId}/download`)
    );
  };

  const handleLoadSemesterArchiveForIjazah = async (backupId: number) => {
    return await apiFetch<{
      academicYear: string;
      semester: string;
      label?: string;
      snapshot: BackupFileShape;
    }>(`/api/semester-backups/${backupId}/download`);
  };

  const handleRestoreSemesterArchive = async (backupId: number) => {
    return await runWithFeedback(
      'Memulihkan arsip semester...',
      'Arsip semester berhasil dipulihkan.',
      async () => {
        const summary = await apiFetch<{
          studentsCount: number;
          subjectsCount: number;
          gradesCount: number;
          extracurricularsCount: number;
          membersCount?: number;
          classesCount?: number;
        }>(`/api/semester-backups/${backupId}/restore`, {
          method: 'POST',
        });
        await loadWorkspace();
        return summary;
      }
    );
  };

  const handleDeleteSemesterArchive = async (backupId: number) => {
    await runWithFeedback(
      'Menghapus arsip semester...',
      'Arsip semester berhasil dihapus.',
      async () => {
        await apiFetch(`/api/semester-backups/${backupId}`, {
          method: 'DELETE',
        });
        await loadWorkspace();
      }
    );
  };

  const handleTransitionSemester = async (payload: {
    nextAcademicYear: string;
    nextSemester: 'Ganjil' | 'Genap';
    archiveLabel?: string;
    clearGradesAndAttendance: boolean;
    clearCpTp: boolean;
  }) => {
    return await runWithFeedback(
      'Memproses pergantian semester...',
      (res) =>
        `Berhasil mengarsipkan semester lama dan beralih ke ${res.nextAcademicYear} (${res.nextSemester}).`,
      async () => {
        const res = await apiFetch<{
          nextAcademicYear: string;
          nextSemester: string;
          clearedSemesterEntries: boolean;
          clearedCpTp: boolean;
        }>('/api/semester-transition', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await loadWorkspace();
        return res;
      }
    );
  };

  const handleClearWorkspaceData = async (payload: {
    archiveBeforeClear: boolean;
    clearGradesAndAttendance: boolean;
    clearStudentExtracurriculars: boolean;
    clearStudentKokurikuler?: boolean;
    clearCpTp: boolean;
    clearStudents: boolean;
    clearClassesAndMajors: boolean;
    clearSubjects: boolean;
    clearTeachingAssignments: boolean;
    clearActivities: boolean;
    clearNonAdminTeachers: boolean;
  }) => {
    return await runWithFeedback(
      'Mengosongkan data aplikasi...',
      'Data yang dipilih berhasil dikosongkan.',
      async () => {
        const res = await apiFetch<{
          archiveId: number | null;
          deletedStudents: number;
          deletedGrades: number;
          deletedExtras: number;
          deletedKokurikulerEntries?: number;
          deletedCps: number;
          deletedTps: number;
          deletedSubjects: number;
          deletedClasses: number;
          deletedMajors: number;
          deletedAssignments: number;
          deletedActivities: number;
          deletedKokurikulerActivities?: number;
          deletedMembers: number;
        }>('/api/workspace/clear', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSelectedPrintStudentId(0);
        setSelectedCpTpSubjectId(0);
        await loadWorkspace();
        return res;
      }
    );
  };

  const handlePromoteStudents = async (
    payload: PromoteStudentsRequest
  ): Promise<PromoteStudentsResponse> => {
    return await runWithFeedback(
      'Memproses kenaikan kelas otomatis...',
      (res) => {
        const parts: string[] = [];
        if (res.promotedCount > 0) parts.push(`${res.promotedCount} murid naik kelas`);
        if (res.createdClassesCount > 0)
          parts.push(`${res.createdClassesCount} kelas tujuan baru dibuat`);
        if (res.stayedCount > 0) parts.push(`${res.stayedCount} murid tinggal kelas`);
        if (res.graduatedCount > 0)
          parts.push(`${res.graduatedCount} murid lulus masuk Data Alumni`);
        return `Kenaikan kelas berhasil diproses${parts.length ? `: ${parts.join(', ')}` : ''}.`;
      },
      async () => {
        const res = await apiFetch<PromoteStudentsResponse>('/api/students/promote', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSelectedPrintStudentId(0);
        await loadWorkspace();
        return res;
      }
    );
  };

  const handleCreateAlumni = async (data: Partial<Alumni>) => {
    await runWithFeedback('Menambahkan data alumni...', 'Data alumni berhasil ditambahkan.', async () => {
      await apiFetch('/api/alumni', { method: 'POST', body: JSON.stringify(data) });
      await loadWorkspace();
    });
  };

  const handleUpdateAlumni = async (id: number, data: Partial<Alumni>) => {
    await runWithFeedback('Memperbarui data alumni...', 'Data alumni berhasil diperbarui.', async () => {
      await apiFetch(`/api/alumni/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      await loadWorkspace();
    });
  };

  const handleDeleteAlumni = async (id: number) => {
    await runWithFeedback('Menghapus data alumni...', 'Data alumni berhasil dihapus.', async () => {
      await apiFetch(`/api/alumni/${id}`, { method: 'DELETE' });
      await loadWorkspace();
    });
  };

  const handleRestoreAlumniToStudent = async (alumniId: number, targetClassId: number) => {
    await runWithFeedback(
      'Mengembalikan alumni ke kelas aktif...',
      'Alumni berhasil dikembalikan ke daftar siswa aktif.',
      async () => {
        await apiFetch(`/api/alumni/${alumniId}/restore-student`, {
          method: 'POST',
          body: JSON.stringify({ targetClassId }),
        });
        await loadWorkspace();
      }
    );
  };

  const handleSaveMyAvatar = async (avatarUrl: string, name?: string) => {
    await runWithFeedback(
      'Menyimpan foto profil akun...',
      'Foto dan profil akun berhasil diperbarui.',
      async () => {
        await apiFetch('/api/profile/avatar', {
          method: 'PUT',
          body: JSON.stringify({ avatarUrl, name }),
        });
        await loadWorkspace();
      }
    );
  };

  const availableRoleViews = useMemo<PortalRoleMode[]>(() => {
    if (!workspace) return [];
    const views: PortalRoleMode[] = [];
    if (workspace.currentMember.isAdmin) views.push('admin');
    if (workspace.currentMember.isAdmin || workspace.currentMember.homeroomClassIds.length > 0) {
      views.push('wali');
    }
    if (workspace.currentMember.isAdmin || workspace.currentMember.assignments.length > 0) {
      views.push('mapel');
    }
    if (
      workspace.currentMember.isAdmin ||
      workspace.currentMember.coachedActivityIds.length > 0 ||
      (workspace.currentMember.coachedKokurikulerIds?.length ?? 0) > 0
    ) {
      views.push('eskul');
    }
    if (views.length === 0) views.push('mapel');
    return views;
  }, [workspace]);

  const effectiveRoleView: PortalRoleMode = useMemo(() => {
    if (requestedRoleView && availableRoleViews.includes(requestedRoleView)) {
      return requestedRoleView;
    }
    return availableRoleViews[0] ?? 'admin';
  }, [requestedRoleView, availableRoleViews]);

  const roleMismatchNotice = useMemo(() => {
    if (!workspace || !requestedRoleView) return null;
    if (availableRoleViews.includes(requestedRoleView)) return null;
    if (requestedRoleView === 'admin') {
      return `Akun ${workspace.user.email} terdaftar bukan sebagai Admin Sekolah. Menampilkan ruang kerja sesuai hak akses Anda.`;
    }
    if (requestedRoleView === 'wali') {
      return `Akun ${workspace.user.email} tidak memiliki penugasan Wali Kelas. Menampilkan ruang kerja sesuai hak akses Anda.`;
    }
    if (requestedRoleView === 'eskul') {
      return `Akun ${workspace.user.email} belum ditugaskan sebagai Pembina Ekstrakurikuler atau Koordinator Kokurikuler. Menampilkan ruang kerja sesuai hak akses Anda.`;
    }
    return null;
  }, [workspace, requestedRoleView, availableRoleViews]);

  const navGroups = useMemo(() => {
    if (!workspace) return [];
    const { isAdmin } = workspace.currentMember;

    if (effectiveRoleView === 'admin' && isAdmin) {
      return [
        {
          category: 'Utama & Monitoring',
          items: [
            { id: 'overview' as TabKey, label: 'Ringkasan', icon: LayoutDashboard },
            { id: 'progress' as TabKey, label: 'Progres Guru, Wali & Eskul', icon: BarChart3 },
          ],
        },
        {
          category: 'Penilaian Guru Mapel',
          items: [
            { id: 'cptp' as TabKey, label: '1. Elemen, CP & TP', icon: ListChecks },
            { id: 'grades' as TabKey, label: '2. Input Nilai Rapor', icon: FileSpreadsheet },
          ],
        },
        {
          category: 'Tugas Wali Kelas',
          items: [
            { id: 'attendance' as TabKey, label: 'Absensi & Catatan Wali', icon: ClipboardList },
          ],
        },
        {
          category: 'Kokurikuler & Ekstrakurikuler',
          items: [
            { id: 'kokurikuler' as TabKey, label: 'Kokurikuler (3 Bentuk)', icon: Compass },
            { id: 'extracurriculars' as TabKey, label: 'Ekstrakurikuler', icon: Award },
          ],
        },
        {
          category: 'Leger & Cetak Rapor',
          items: [
            { id: 'ledger' as TabKey, label: 'Leger Nilai', icon: TableProperties },
            { id: 'ijazah' as TabKey, label: 'Nilai Ijazah', icon: ScrollText },
            { id: 'cover' as TabKey, label: 'Cetak Sampul Rapor', icon: BookMarked },
            { id: 'print' as TabKey, label: 'Cetak Rapor A4', icon: Printer },
          ],
        },
        {
          category: 'Master Data & Sistem',
          items: [
            { id: 'classes' as TabKey, label: 'Data Kelas', icon: Layers },
            { id: 'students' as TabKey, label: 'Data Murid', icon: Users },
            { id: 'alumni' as TabKey, label: 'Data Alumni', icon: GraduationCap },
            { id: 'subjects' as TabKey, label: 'Mata Pelajaran', icon: BookOpen },
            { id: 'teachers' as TabKey, label: 'Guru & Penugasan', icon: UserCog },
            { id: 'backup' as TabKey, label: 'Backup & Restore', icon: DatabaseBackup },
            { id: 'settings' as TabKey, label: 'Pengaturan Sekolah', icon: Settings },
          ],
        },
      ];
    }

    if (effectiveRoleView === 'wali') {
      const waliGroups = [
        {
          category: 'Utama',
          items: [{ id: 'overview' as TabKey, label: 'Ringkasan', icon: LayoutDashboard }],
        },
        {
          category: 'Pengelolaan Wali Kelas',
          items: [
            { id: 'classes' as TabKey, label: 'Data Kelas', icon: Layers },
            { id: 'students' as TabKey, label: 'Data Murid', icon: Users },
            { id: 'grades' as TabKey, label: 'Perbaikan & Input Nilai', icon: FileSpreadsheet },
            { id: 'kokurikuler' as TabKey, label: 'Kokurikuler (3 Bentuk)', icon: Compass },
            { id: 'attendance' as TabKey, label: 'Absensi & Catatan Wali', icon: ClipboardList },
          ],
        },
        {
          category: 'Leger & Cetak Rapor',
          items: [
            { id: 'ledger' as TabKey, label: 'Leger Nilai', icon: TableProperties },
            { id: 'ijazah' as TabKey, label: 'Nilai Ijazah', icon: ScrollText },
            { id: 'cover' as TabKey, label: 'Cetak Sampul Rapor', icon: BookMarked },
            { id: 'print' as TabKey, label: 'Cetak Rapor A4', icon: Printer },
          ],
        },
      ];
      if (isAdmin || workspace.currentMember.homeroomClassIds.length > 0) {
        waliGroups.push({
          category: 'Arsip & Cadangan',
          items: [{ id: 'backup' as TabKey, label: 'Backup & Restore', icon: DatabaseBackup }],
        });
      }
      return waliGroups;
    }

    if (effectiveRoleView === 'eskul') {
      const eskulItems: Array<{ id: TabKey; label: string; icon: typeof Award }> = [];
      if (
        isAdmin ||
        (workspace.currentMember.coachedKokurikulerIds?.length ?? 0) > 0 ||
        workspace.currentMember.homeroomClassIds.length > 0
      ) {
        eskulItems.push({
          id: 'kokurikuler',
          label: 'Kokurikuler (3 Bentuk)',
          icon: Compass,
        });
      }
      if (isAdmin || workspace.currentMember.coachedActivityIds.length > 0) {
        eskulItems.push({
          id: 'extracurriculars',
          label: 'Ekstrakurikuler',
          icon: Award,
        });
      }
      return [
        {
          category: 'Utama',
          items: [{ id: 'overview' as TabKey, label: 'Ringkasan', icon: LayoutDashboard }],
        },
        {
          category: 'Kokurikuler & Ekstrakurikuler',
          items: eskulItems,
        },
      ];
    }

    return [
      {
        category: 'Utama',
        items: [{ id: 'overview' as TabKey, label: 'Ringkasan', icon: LayoutDashboard }],
      },
      {
        category: 'Penilaian Guru Mapel',
        items: [
          { id: 'cptp' as TabKey, label: '1. Elemen, CP & TP', icon: ListChecks },
          { id: 'grades' as TabKey, label: '2. Input Nilai Rapor', icon: FileSpreadsheet },
        ],
      },
    ];
  }, [workspace, effectiveRoleView]);

  const navItems = useMemo(() => navGroups.flatMap((group) => group.items), [navGroups]);

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((item) => item.id === activeTab)) {
      setActiveTab('overview');
    }
  }, [navItems, activeTab]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    if (!q || !workspace) return { menus: [], students: [] };
    const matchedMenus = navItems
      .filter((item) => item.label.toLowerCase().includes(q))
      .slice(0, 5);
    const matchedStudents = workspace.students
      .filter(
        (st) =>
          st.fullName.toLowerCase().includes(q) ||
          st.nisn.toLowerCase().includes(q) ||
          st.className.toLowerCase().includes(q)
      )
      .slice(0, 5);
    return { menus: matchedMenus, students: matchedStudents };
  }, [quickSearch, navItems, workspace]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Memeriksa sesi masuk...</div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <AuthPortal
        onGoogleLogin={handleGoogleLogin}
        authLoading={authLoading}
        authError={authError}
      />
    );
  }

  if (workspaceLoading && !workspace) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full space-y-4">
          <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
          <p className="text-xs text-slate-500 pt-2">
            Menyiapkan ruang kerja sekolah dari PostgreSQL...
          </p>
        </div>
      </div>
    );
  }

  if (workspaceError && !workspace) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full space-y-4">
          <h2 className="text-lg font-bold text-slate-950">Gagal Memuat Data</h2>
          <p className="text-sm text-red-700">{workspaceError}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={workspaceLoading}
              onClick={() => loadWorkspace(true)}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg"
            >
              {workspaceLoading ? 'Memuat Ulang...' : 'Coba Lagi'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!workspace || !workspace.schoolSettings) return null;

  const activeNavGroup = navGroups.find((g) => g.items.some((i) => i.id === activeTab));
  const activeNavLabel = navItems.find((i) => i.id === activeTab)?.label ?? 'E-Rapor';

  const roleLabels: string[] = [];
  if (workspace.currentMember.isAdmin) roleLabels.push('Admin');
  if (workspace.currentMember.homeroomClassIds.length > 0) {
    const names = workspace.classes
      .filter((c) => workspace.currentMember.homeroomClassIds.includes(c.id))
      .map((c) => c.name);
    roleLabels.push(`Wali Kelas ${names.join(', ')}`);
  }
  if (workspace.currentMember.assignments.length > 0) {
    roleLabels.push('Guru Mapel');
  }
  if (workspace.currentMember.coachedActivityIds.length > 0) {
    roleLabels.push('Pembina Eskul');
  }
  if ((workspace.currentMember.coachedKokurikulerIds?.length ?? 0) > 0) {
    roleLabels.push('Koordinator Kokurikuler');
  }

  const renderRoleSwitcher = () => {
    if (availableRoleViews.length <= 1) return null;
    const labelMap: Record<PortalRoleMode, string> = {
      admin: 'Admin',
      wali: 'Wali',
      mapel: 'Mapel',
      eskul: 'Eskul',
    };
    return (
      <div className="space-y-1">
        <span className="block text-[11px] font-semibold text-slate-500">
          Mode Portal Aktif
        </span>
        <div
          className={`grid gap-1 p-1 bg-slate-100 rounded-lg ${
            availableRoleViews.length === 4
              ? 'grid-cols-4'
              : availableRoleViews.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-2'
          }`}
        >
          {availableRoleViews.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setRequestedRoleView(mode)}
              className={`px-1.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                effectiveRoleView === mode
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {labelMap[mode]}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden print:h-auto print:overflow-visible bg-[#f4f7fb] flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:h-full w-64 bg-white border-r border-slate-200/80 shrink-0 overflow-y-auto overscroll-contain">
        {/* Vibrant Cobalt-Blue Top Brand Cap */}
        <div className="bg-gradient-to-b from-[#1e6af0] to-[#1757d6] text-white px-5 pt-6 pb-9 text-center shrink-0">
          <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 mx-auto flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <span className="block font-display text-xl font-bold tracking-tight mt-2.5">
            E-Rapor
          </span>
          <p className="text-[11px] text-blue-100/90 mt-1 leading-snug line-clamp-2">
            {workspace.schoolSettings.schoolName}
          </p>
        </div>

        {/* White Curved Nav Container overlapping Blue Cap */}
        <nav className="relative z-10 -mt-4 bg-white rounded-t-3xl flex-1 px-3.5 pt-5 pb-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.category} className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-semibold text-slate-400">
                {group.category}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-[13.5px] font-medium rounded-xl transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#1967e7] text-white font-semibold shadow-[0_6px_16px_-4px_rgba(25,103,231,0.45)]'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100/80'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="px-3.5 py-3 border-t border-slate-100 bg-white space-y-2.5 shrink-0">
          {renderRoleSwitcher()}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-start gap-2.5 px-3.5 py-2 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white h-full flex flex-col border-r border-slate-200 overflow-y-auto overscroll-contain">
            <div className="bg-gradient-to-b from-[#1e6af0] to-[#1757d6] text-white px-5 pt-5 pb-8 shrink-0 relative">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="absolute top-3 right-3 p-1.5 text-white/80 hover:text-white rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="text-center pt-1">
                <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 mx-auto flex items-center justify-center">
                  <GraduationCap className="w-5 h-5 text-white" />
                </div>
                <span className="block font-display text-lg font-bold tracking-tight mt-2">
                  E-Rapor
                </span>
                <p className="text-[11px] text-blue-100/90 mt-0.5 truncate">
                  {workspace.schoolSettings.schoolName}
                </p>
              </div>
            </div>

            <nav className="relative z-10 -mt-4 bg-white rounded-t-3xl flex-1 px-3.5 pt-5 pb-4 space-y-5">
              {navGroups.map((group) => (
                <div key={group.category} className="space-y-1">
                  <div className="px-3 pb-1 text-[11px] font-semibold text-slate-400">
                    {group.category}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-[13.5px] font-medium rounded-xl transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#1967e7] text-white font-semibold shadow-[0_6px_16px_-4px_rgba(25,103,231,0.45)]'
                            : 'text-slate-600 hover:bg-slate-100/80'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div className="px-3.5 py-3 border-t border-slate-100 bg-white space-y-2.5 shrink-0">
              {renderRoleSwitcher()}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-start gap-2.5 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl"
              >
                <LogOut className="w-4 h-4" />
                Keluar Akun
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden print:h-auto print:overflow-visible">
        <header className="no-print shrink-0 bg-white border-b border-slate-200/80 px-4 sm:px-7 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-950 rounded-lg hover:bg-slate-100"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-base sm:text-lg font-bold text-slate-950 truncate">
                  {activeNavLabel}
                </span>
                {activeNavGroup && (
                  <span className="hidden xl:inline text-xs text-slate-400 truncate">
                    · {activeNavGroup.category}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Functional Quick Search Bar */}
            <div ref={searchBoxRef} className="relative hidden md:block w-60 lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={quickSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setQuickSearch(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Cari menu atau nama murid..."
                aria-label="Cari menu atau nama murid"
                className="w-full h-9 pl-9 pr-3 text-xs bg-slate-100/80 border border-slate-200/80 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#1967e7] focus:ring-2 focus:ring-[#1967e7]/15"
              />
              {searchFocused && quickSearch.trim().length > 0 && (
                <div className="absolute right-0 mt-1.5 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 py-2 max-h-80 overflow-y-auto">
                  {searchResults.menus.length === 0 && searchResults.students.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-slate-500 text-center">
                      Tidak ditemukan hasil untuk &ldquo;{quickSearch}&rdquo;.
                    </div>
                  ) : (
                    <>
                      {searchResults.menus.length > 0 && (
                        <div className="px-2 pb-1">
                          <div className="px-2 py-1 text-[10px] font-semibold text-slate-400">
                            Menu Aplikasi
                          </div>
                          {searchResults.menus.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setActiveTab(m.id);
                                setQuickSearch('');
                                setSearchFocused(false);
                              }}
                              className="w-full text-left px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-[#1967e7] rounded-lg flex items-center justify-between"
                            >
                              <span className="truncate">{m.label}</span>
                              <span className="text-[10px] text-slate-400 shrink-0">Buka</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.students.length > 0 && (
                        <div className="px-2 pt-1 border-t border-slate-100">
                          <div className="px-2 py-1 text-[10px] font-semibold text-slate-400">
                            Peserta Didik
                          </div>
                          {searchResults.students.map((st) => {
                            const canOpen =
                              workspace.currentMember.isAdmin ||
                              (st.classId !== null &&
                                st.classId !== undefined &&
                                workspace.currentMember.homeroomClassIds.includes(st.classId));
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => {
                                  if (canOpen) {
                                    handleOpenStudentReport(st.id);
                                  } else if (navItems.some((n) => n.id === 'students')) {
                                    setActiveTab('students');
                                  }
                                  setQuickSearch('');
                                  setSearchFocused(false);
                                }}
                                className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-blue-50 rounded-lg flex items-center justify-between gap-2"
                              >
                                <span className="font-medium text-slate-800 truncate">
                                  {st.fullName}
                                </span>
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  Kelas {st.className}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <span className="hidden xl:inline text-xs font-medium text-slate-500 whitespace-nowrap">
              Sem. {workspace.schoolSettings.semester} · {workspace.schoolSettings.academicYear}
            </span>

            {/* Profile Lockup matching reference top-right header */}
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="inline-flex items-center gap-2.5 pl-1.5 pr-2 py-1 rounded-xl hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              title="Akun & Pengaturan Foto Profil"
            >
              <UserAvatarBadge
                customAvatarUrl={workspace.currentMember.avatarUrl}
                gmailPhotoUrl={firebaseUser.photoURL}
                name={workspace.currentMember.name || workspace.user.name}
                email={workspace.user.email}
                sizeClass="w-8 h-8"
                textSizeClass="text-[11px]"
              />
              <div className="hidden sm:block text-left min-w-0 max-w-[165px]">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  Halo, {workspace.currentMember.name || workspace.user.name}
                </p>
                <p className="text-[10.5px] text-slate-500 truncate">
                  {roleLabels[0] || workspace.user.email}
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        </header>

        <div
          ref={mainScrollRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain print:overflow-visible print:h-auto"
        >
          <main className="p-4 sm:p-7 max-w-[1360px] w-full mx-auto">
          {roleMismatchNotice && (
            <div className="mb-5 p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs font-medium text-amber-900 flex items-center justify-between gap-3">
              <span>{roleMismatchNotice}</span>
              <button
                type="button"
                onClick={() => setRequestedRoleView(effectiveRoleView)}
                className="text-xs font-semibold text-amber-950 hover:underline shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewTab
              activeRoleView={effectiveRoleView}
              currentMember={workspace.currentMember}
              schoolSettings={workspace.schoolSettings}
              classes={workspace.classes}
              students={workspace.students}
              subjects={workspace.subjects}
              grades={workspace.grades}
              onNavigateTab={(tab) => setActiveTab(tab as TabKey)}
              onOpenStudentReport={handleOpenStudentReport}
            />
          )}

          {activeTab === 'progress' && workspace.currentMember.isAdmin && (
            <AdminProgressTab
              schoolSettings={workspace.schoolSettings}
              members={workspace.members}
              classes={workspace.classes}
              subjects={workspace.subjects}
              teachingAssignments={workspace.teachingAssignments}
              students={workspace.students}
              learningCompetencies={workspace.learningCompetencies}
              learningObjectives={workspace.learningObjectives}
              grades={workspace.grades}
              extracurricularActivities={workspace.extracurricularActivities}
              extracurriculars={workspace.extracurriculars}
              onNavigateTab={(tab) => setActiveTab(tab as TabKey)}
            />
          )}

          {activeTab === 'grades' &&
            (workspace.currentMember.isAdmin ||
              workspace.currentMember.assignments.length > 0 ||
              workspace.currentMember.homeroomClassIds.length > 0) && (
              <GradeInputTab
                activeRoleView={effectiveRoleView}
                currentMember={workspace.currentMember}
                classes={workspace.classes}
                students={workspace.students}
                subjects={workspace.subjects}
                learningCompetencies={workspace.learningCompetencies}
                learningObjectives={workspace.learningObjectives}
                grades={workspace.grades}
                initialClassId={selectedGradeClassId || undefined}
                initialSubjectId={selectedGradeSubjectId || undefined}
                onSaveGrades={handleSaveGrades}
                onOpenCpTp={
                  workspace.currentMember.isAdmin || workspace.currentMember.assignments.length > 0
                    ? handleOpenCpTpForSubject
                    : undefined
                }
              />
            )}

          {activeTab === 'classes' && (
            <ClassesTab
              currentMember={workspace.currentMember}
              majors={workspace.majors}
              classes={workspace.classes}
              members={workspace.members}
              students={workspace.students}
              onCreateMajor={handleCreateMajor}
              onUpdateMajor={handleUpdateMajor}
              onDeleteMajor={handleDeleteMajor}
              onCreateClass={handleCreateClass}
              onUpdateClass={handleUpdateClass}
              onDeleteClass={handleDeleteClass}
              onOpenStudents={() => setActiveTab('students')}
            />
          )}

          {activeTab === 'students' && (
            <StudentsTab
              currentMember={workspace.currentMember}
              classes={workspace.classes}
              students={workspace.students}
              onCreateStudent={handleCreateStudent}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
              onBatchImport={handleBatchImport}
              onOpenStudentReport={handleOpenStudentReport}
              onOpenPromotionModal={
                workspace.currentMember.isAdmin
                  ? () => setShowPromotionModal(true)
                  : undefined
              }
            />
          )}

          {activeTab === 'alumni' && workspace.currentMember.isAdmin && (
            <AlumniTab
              alumni={workspace.alumni ?? []}
              classes={workspace.classes}
              schoolSettings={workspace.schoolSettings}
              onCreateAlumni={handleCreateAlumni}
              onUpdateAlumni={handleUpdateAlumni}
              onDeleteAlumni={handleDeleteAlumni}
              onRestoreAlumniToStudent={handleRestoreAlumniToStudent}
              onOpenPromotionModal={() => setShowPromotionModal(true)}
            />
          )}

          {activeTab === 'subjects' && (
            <SubjectsTab
              currentMember={workspace.currentMember}
              subjects={workspace.subjects}
              competencies={workspace.learningCompetencies}
              objectives={workspace.learningObjectives}
              onCreateSubject={handleCreateSubject}
              onUpdateSubject={handleUpdateSubject}
              onDeleteSubject={handleDeleteSubject}
              onOpenCpTp={handleOpenCpTpForSubject}
            />
          )}

          {activeTab === 'cptp' && (
            <CpTpTab
              currentMember={workspace.currentMember}
              subjects={workspace.subjects}
              competencies={workspace.learningCompetencies}
              objectives={workspace.learningObjectives}
              initialSubjectId={selectedCpTpSubjectId || undefined}
              onCreateCp={handleCreateCp}
              onUpdateCp={handleUpdateCp}
              onDeleteCp={handleDeleteCp}
              onCreateTp={handleCreateTp}
              onUpdateTp={handleUpdateTp}
              onDeleteTp={handleDeleteTp}
              onSeedCpTp={handleSeedCpTp}
              onClearSubjectCpTp={handleClearSubjectCpTp}
              onOpenGrades={() => setActiveTab('grades')}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceExtraTab
              currentMember={workspace.currentMember}
              classes={workspace.classes}
              students={workspace.students}
              extracurriculars={workspace.extracurriculars}
              extracurricularActivities={workspace.extracurricularActivities}
              members={workspace.members}
              onSaveStudentMeta={handleUpdateStudent}
              onSaveStudentMetaBatch={handleSaveStudentMetaBatch}
              onOpenExtracurriculars={
                workspace.currentMember.isAdmin ||
                workspace.currentMember.coachedActivityIds.length > 0
                  ? () => {
                      if (
                        !workspace.currentMember.isAdmin &&
                        workspace.currentMember.coachedActivityIds.length > 0
                      ) {
                        setRequestedRoleView('eskul');
                      }
                      setActiveTab('extracurriculars');
                    }
                  : undefined
              }
            />
          )}

          {activeTab === 'extracurriculars' &&
            (workspace.currentMember.isAdmin ||
              workspace.currentMember.coachedActivityIds.length > 0) && (
              <ExtracurricularTab
                currentMember={workspace.currentMember}
                members={workspace.members}
                classes={workspace.classes}
                students={workspace.students}
                activities={workspace.extracurricularActivities}
                extracurriculars={workspace.extracurriculars}
                onCreateActivity={handleCreateActivity}
                onUpdateActivity={handleUpdateActivity}
                onDeleteActivity={handleDeleteActivity}
                onSaveActivityEntries={handleSaveActivityEntries}
              />
            )}

          {activeTab === 'kokurikuler' &&
            (workspace.currentMember.isAdmin ||
              workspace.currentMember.homeroomClassIds.length > 0 ||
              (workspace.currentMember.coachedKokurikulerIds?.length ?? 0) > 0) && (
              <KokurikulerTab
                currentMember={workspace.currentMember}
                members={workspace.members}
                classes={workspace.classes}
                students={workspace.students}
                activities={workspace.kokurikulerActivities ?? []}
                entries={workspace.kokurikulerEntries ?? []}
                onSeedDefaults={handleSeedKokurikulerDefaults}
                onCreateActivity={handleCreateKokurikulerActivity}
                onUpdateActivity={handleUpdateKokurikulerActivity}
                onDeleteActivity={handleDeleteKokurikulerActivity}
                onSaveActivityEntries={handleSaveKokurikulerEntries}
                onSaveStudentEntries={handleSaveStudentKokurikuler}
              />
            )}

          {activeTab === 'ledger' && (
            <LedgerTab
              currentMember={workspace.currentMember}
              schoolSettings={workspace.schoolSettings}
              classes={workspace.classes}
              students={workspace.students}
              subjects={workspace.subjects}
              grades={workspace.grades}
              onOpenStudentReport={handleOpenStudentReport}
              onOpenGradeEditor={handleOpenGradeEditor}
            />
          )}

          {activeTab === 'ijazah' && (
            <IjazahTab
              currentMember={workspace.currentMember}
              schoolSettings={workspace.schoolSettings}
              classes={workspace.classes}
              students={workspace.students}
              subjects={workspace.subjects}
              grades={workspace.grades}
              semesterBackups={workspace.semesterBackups ?? []}
              onLoadSemesterArchive={handleLoadSemesterArchiveForIjazah}
            />
          )}

          {activeTab === 'cover' && (
            <CoverPrintTab
              currentMember={workspace.currentMember}
              schoolSettings={workspace.schoolSettings}
              classes={workspace.classes}
              members={workspace.members}
              students={workspace.students}
              selectedStudentId={selectedPrintStudentId}
              onSelectStudentId={setSelectedPrintStudentId}
              onSaveSettings={workspace.currentMember.isAdmin ? handleSaveSettings : undefined}
            />
          )}

          {activeTab === 'print' && (
            <PrintReportTab
              currentMember={workspace.currentMember}
              schoolSettings={workspace.schoolSettings}
              classes={workspace.classes}
              members={workspace.members}
              students={workspace.students}
              subjects={workspace.subjects}
              grades={workspace.grades}
              extracurriculars={workspace.extracurriculars}
              kokurikulerActivities={workspace.kokurikulerActivities ?? []}
              kokurikulerEntries={workspace.kokurikulerEntries ?? []}
              selectedStudentId={selectedPrintStudentId}
              onSelectStudentId={setSelectedPrintStudentId}
              onTogglePublish={(st) =>
                handleUpdateStudent(st.id, { isPublished: !st.isPublished })
              }
            />
          )}

          {activeTab === 'teachers' && workspace.currentMember.isAdmin && (
            <TeachersTab
              currentMember={workspace.currentMember}
              members={workspace.members}
              majors={workspace.majors}
              classes={workspace.classes}
              subjects={workspace.subjects}
              assignments={workspace.teachingAssignments}
              extracurricularActivities={workspace.extracurricularActivities}
              onSaveMember={handleSaveMember}
              onDeleteMember={handleDeleteMember}
              onCreateClass={handleCreateClass}
            />
          )}

          {activeTab === 'backup' &&
            (workspace.currentMember.isAdmin ||
              workspace.currentMember.homeroomClassIds.length > 0) && (
              <BackupTab
                currentMember={workspace.currentMember}
                classes={workspace.classes}
                schoolSettings={workspace.schoolSettings}
                students={workspace.students}
                subjects={workspace.subjects}
                learningCompetencies={workspace.learningCompetencies}
                learningObjectives={workspace.learningObjectives}
                grades={workspace.grades}
                extracurriculars={workspace.extracurriculars}
                semesterBackups={workspace.semesterBackups ?? []}
                onDownloadBackup={handleDownloadBackup}
                onRestoreBackup={handleRestoreBackup}
                onSaveSemesterArchive={handleSaveSemesterArchive}
                onDownloadSemesterArchive={handleDownloadSemesterArchive}
                onRestoreSemesterArchive={handleRestoreSemesterArchive}
                onDeleteSemesterArchive={handleDeleteSemesterArchive}
                onTransitionSemester={handleTransitionSemester}
                onClearWorkspaceData={handleClearWorkspaceData}
                onOpenPromotionModal={
                  workspace.currentMember.isAdmin
                    ? () => setShowPromotionModal(true)
                    : undefined
                }
                onOpenSettings={
                  workspace.currentMember.isAdmin ? () => setActiveTab('settings') : undefined
                }
              />
            )}

          {activeTab === 'settings' && workspace.currentMember.isAdmin && (
            <SettingsTab
              schoolSettings={workspace.schoolSettings}
              onSaveSettings={handleSaveSettings}
              onOpenBackup={() => setActiveTab('backup')}
            />
          )}

          <footer className="no-print mt-8 pt-4 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>© {new Date().getFullYear()} E-Rapor Digital · Kurikulum Merdeka</span>
            <span>{workspace.schoolSettings.schoolName}</span>
          </footer>
          </main>
        </div>
      </div>

      {workspace.currentMember.isAdmin && (
        <ClassPromotionModal
          open={showPromotionModal}
          onClose={() => setShowPromotionModal(false)}
          classes={workspace.classes}
          students={workspace.students}
          academicYear={workspace.schoolSettings.academicYear}
          semester={workspace.schoolSettings.semester}
          onPromote={handlePromoteStudents}
        />
      )}

      <AccountProfileModal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        displayName={workspace.currentMember.name || workspace.user.name}
        email={workspace.user.email}
        roleLabels={roleLabels}
        gmailPhotoUrl={firebaseUser.photoURL}
        currentAvatarUrl={workspace.currentMember.avatarUrl ?? ''}
        onSaveAvatar={handleSaveMyAvatar}
        onLogout={handleLogout}
      />
    </div>
  );
}
