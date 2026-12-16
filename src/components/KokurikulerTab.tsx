import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Pencil,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CurrentMember,
  KOKURIKULER_FORMS,
  KokurikulerActivity,
  KokurikulerEntry,
  SchoolClass,
  SchoolMember,
  Student,
  normalizeKokurikulerForm,
} from '../types/rapor';

interface KokurikulerTabProps {
  currentMember: CurrentMember;
  members: SchoolMember[];
  classes: SchoolClass[];
  students: Student[];
  activities: KokurikulerActivity[];
  entries: KokurikulerEntry[];
  onSeedDefaults: () => Promise<void>;
  onCreateActivity: (payload: {
    activityForm: string;
    name: string;
    coachMemberId: number | null;
    description: string;
    sortOrder: number;
  }) => Promise<void>;
  onUpdateActivity: (
    activityId: number,
    payload: {
      activityForm?: string;
      name?: string;
      coachMemberId?: number | null;
      description?: string;
      sortOrder?: number;
    }
  ) => Promise<void>;
  onDeleteActivity: (activityId: number) => Promise<void>;
  onSaveActivityEntries: (
    activityId: number,
    participants: Array<{
      studentId: number;
      predicate: string;
      description: string;
      activityName?: string;
    }>,
    scopedClassId?: number | null,
    options?: { activityName?: string; replaceOtherForms?: boolean }
  ) => Promise<void>;
  onSaveStudentEntries: (
    studentId: number,
    items: Array<{
      activityId?: number | null;
      activityForm: string;
      activityName: string;
      predicate: string;
      description: string;
    }>
  ) => Promise<void>;
}

interface ParticipantDraft {
  active: boolean;
  predicate: string;
  description: string;
}

interface StudentFormDraft {
  enabled: boolean;
  activityId: number | null;
  activityName: string;
  predicate: string;
  description: string;
}

function getFormShortBadge(form: string): string {
  const norm = normalizeKokurikulerForm(form);
  if (norm === KOKURIKULER_FORMS[0]) return 'Bentuk 1 · Lintas Disiplin';
  if (norm === KOKURIKULER_FORMS[1]) return 'Bentuk 2 · 7KAIH';
  return 'Bentuk 3 · Cara Lainnya';
}

function defaultDescriptionFor(activityName: string, activityForm: string, predicate: string): string {
  const cleanPred = predicate.toLowerCase();
  if (cleanPred === 'sangat baik') {
    return `Menunjukkan antusiasme, kolaborasi, dan capaian sangat baik dalam kegiatan ${activityName} (${activityForm}).`;
  }
  if (cleanPred === 'cukup') {
    return `Mengikuti kegiatan ${activityName} (${activityForm}) dengan cukup baik dan perlu konsistensi lebih lanjut.`;
  }
  if (cleanPred === 'kurang') {
    return `Perlu bimbingan dan pendampingan lebih lanjut agar lebih aktif dalam kegiatan ${activityName} (${activityForm}).`;
  }
  return `Menunjukkan partisipasi aktif dan capaian baik dalam kegiatan ${activityName} (${activityForm}).`;
}

export const KokurikulerTab: React.FC<KokurikulerTabProps> = ({
  currentMember,
  members,
  classes,
  students,
  activities,
  entries,
  onSeedDefaults,
  onCreateActivity,
  onUpdateActivity,
  onDeleteActivity,
  onSaveActivityEntries,
  onSaveStudentEntries,
}) => {
  const canEditByStudent =
    currentMember.isAdmin || currentMember.homeroomClassIds.length > 0;

  const scopedClasses = useMemo(() => {
    if (
      currentMember.isAdmin ||
      (currentMember.coachedKokurikulerIds ?? []).length > 0
    ) {
      return classes;
    }
    return classes.filter((c) => currentMember.homeroomClassIds.includes(c.id));
  }, [classes, currentMember]);

  const [viewMode, setViewMode] = useState<'activity' | 'student'>('activity');
  const [selectedActivityId, setSelectedActivityId] = useState<number>(activities[0]?.id ?? 0);
  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>(
    () => scopedClasses[0]?.id ?? 'all'
  );
  const [classActivityName, setClassActivityName] = useState<string>('');
  const [replaceOtherForms, setReplaceOtherForms] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkPredicate, setBulkPredicate] = useState<string>('Baik');
  const [drafts, setDrafts] = useState<Record<number, ParticipantDraft>>({});
  const [savingEntries, setSavingEntries] = useState(false);
  const [seedingDefaults, setSeedingDefaults] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Per-student 3-form mode state
  const [studentClassFilter, setStudentClassFilter] = useState<number | 'all'>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<number>(students[0]?.id ?? 0);
  const [studentFormDrafts, setStudentFormDrafts] = useState<Record<string, StudentFormDraft>>({});
  const [savingStudentEntries, setSavingStudentEntries] = useState(false);

  // Admin modal for adding/editing Kokurikuler activity
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [editingActivity, setEditingActivity] = useState<KokurikulerActivity | null>(null);
  const [actForm, setActForm] = useState<string>(KOKURIKULER_FORMS[0]);
  const [actName, setActName] = useState('');
  const [actCoachId, setActCoachId] = useState<string>('');
  const [actDescription, setActDescription] = useState('');
  const [savingActivity, setSavingActivity] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingActivityId, setDeletingActivityId] = useState<number | null>(null);

  useEffect(() => {
    if (
      scopedClasses.length > 0 &&
      selectedClassId !== 'all' &&
      !scopedClasses.some((c) => c.id === selectedClassId)
    ) {
      setSelectedClassId(scopedClasses[0].id);
    }
  }, [scopedClasses, selectedClassId]);

  useEffect(() => {
    if (activities.length > 0 && !activities.some((a) => a.id === selectedActivityId)) {
      const preferred =
        activities.find((a) => (currentMember.coachedKokurikulerIds ?? []).includes(a.id)) ??
        activities[0];
      setSelectedActivityId(preferred.id);
    }
  }, [activities, selectedActivityId, currentMember.coachedKokurikulerIds]);

  const activeActivity = useMemo(
    () => activities.find((a) => a.id === selectedActivityId) ?? null,
    [activities, selectedActivityId]
  );

  // Students allowed for activity grading view
  const activityEligibleStudents = useMemo(() => {
    if (!activeActivity) return students;
    const isAdminOrCoach =
      currentMember.isAdmin ||
      activeActivity.coachMemberId === currentMember.id ||
      (currentMember.coachedKokurikulerIds ?? []).includes(activeActivity.id);
    if (isAdminOrCoach) return students;
    return students.filter(
      (s) => s.classId !== null && s.classId !== undefined && currentMember.homeroomClassIds.includes(s.classId)
    );
  }, [activeActivity, students, currentMember]);

  // Sync class-specific activity name when switching activity or class
  useEffect(() => {
    if (!activeActivity) {
      setClassActivityName('');
      return;
    }
    const targetStudentIds = new Set(
      (selectedClassId === 'all'
        ? activityEligibleStudents
        : activityEligibleStudents.filter((s) => s.classId === selectedClassId)
      ).map((s) => s.id)
    );
    const existingClassEntry = entries.find(
      (e) =>
        targetStudentIds.has(e.studentId) &&
        (e.activityId === activeActivity.id ||
          e.activityName.trim().toLowerCase() === activeActivity.name.trim().toLowerCase()) &&
        e.activityName.trim().length > 0
    );
    setClassActivityName(existingClassEntry?.activityName || activeActivity.name);
  }, [activeActivity?.id, activeActivity?.name, selectedClassId, activityEligibleStudents, entries]);

  const effectiveClassActivityName = useMemo(
    () => classActivityName.trim() || activeActivity?.name || '',
    [classActivityName, activeActivity?.name]
  );

  // Initialize participant drafts for active activity
  useEffect(() => {
    if (!activeActivity) {
      setDrafts({});
      return;
    }
    const nextDrafts: Record<number, ParticipantDraft> = {};
    const actNameLower = activeActivity.name.trim().toLowerCase();

    for (const st of students) {
      const matched = entries.find(
        (e) =>
          e.studentId === st.id &&
          (e.activityId === activeActivity.id ||
            e.activityName.trim().toLowerCase() === actNameLower)
      );
      if (matched) {
        nextDrafts[st.id] = {
          active: true,
          predicate: matched.predicate || 'Baik',
          description:
            matched.description ||
            defaultDescriptionFor(
              matched.activityName || activeActivity.name,
              activeActivity.activityForm,
              matched.predicate || 'Baik'
            ),
        };
      } else {
        nextDrafts[st.id] = {
          active: false,
          predicate: 'Baik',
          description: defaultDescriptionFor(activeActivity.name, activeActivity.activityForm, 'Baik'),
        };
      }
    }
    setDrafts(nextDrafts);
    setFeedback(null);
  }, [activeActivity?.id, activeActivity?.name, activeActivity?.activityForm, students, entries]);

  const canManageActiveActivity = Boolean(
    activeActivity &&
      (currentMember.isAdmin ||
        activeActivity.coachMemberId === currentMember.id ||
        (currentMember.coachedKokurikulerIds ?? []).includes(activeActivity.id) ||
        currentMember.homeroomClassIds.length > 0)
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activityEligibleStudents.filter((st) => {
      if (selectedClassId !== 'all' && st.classId !== selectedClassId) return false;
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.nisn.toLowerCase().includes(q) ||
        st.className.toLowerCase().includes(q)
      );
    });
  }, [activityEligibleStudents, selectedClassId, searchQuery]);

  // Students for per-student 3-form mode
  const editableStudents = useMemo(() => {
    const base = currentMember.isAdmin
      ? students
      : students.filter(
          (s) =>
            s.classId !== null &&
            s.classId !== undefined &&
            currentMember.homeroomClassIds.includes(s.classId)
        );
    if (studentClassFilter === 'all') return base;
    return base.filter((s) => s.classId === studentClassFilter);
  }, [students, currentMember, studentClassFilter]);

  useEffect(() => {
    if (editableStudents.length > 0 && !editableStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(editableStudents[0].id);
    }
  }, [editableStudents, selectedStudentId]);

  const activeStudent = useMemo(
    () => editableStudents.find((s) => s.id === selectedStudentId) ?? editableStudents[0] ?? null,
    [editableStudents, selectedStudentId]
  );

  useEffect(() => {
    if (!activeStudent) {
      setStudentFormDrafts({});
      return;
    }
    const studentEntries = entries.filter((e) => e.studentId === activeStudent.id);
    const next: Record<string, StudentFormDraft> = {};

    for (const form of KOKURIKULER_FORMS) {
      const matchedEntry = studentEntries.find(
        (e) => normalizeKokurikulerForm(e.activityForm) === form
      );
      const defaultMaster = activities.find(
        (a) => normalizeKokurikulerForm(a.activityForm) === form
      );
      if (matchedEntry) {
        next[form] = {
          enabled: true,
          activityId: matchedEntry.activityId ?? defaultMaster?.id ?? null,
          activityName: matchedEntry.activityName || defaultMaster?.name || form,
          predicate: matchedEntry.predicate || 'Baik',
          description:
            matchedEntry.description ||
            defaultDescriptionFor(
              matchedEntry.activityName || defaultMaster?.name || form,
              form,
              matchedEntry.predicate || 'Baik'
            ),
        };
      } else {
        const baseName = defaultMaster?.name || form;
        next[form] = {
          enabled: false,
          activityId: defaultMaster?.id ?? null,
          activityName: baseName,
          predicate: 'Baik',
          description: defaultDescriptionFor(baseName, form, 'Baik'),
        };
      }
    }
    setStudentFormDrafts(next);
  }, [activeStudent?.id, entries, activities]);

  const missingDefaultFormsCount = useMemo(() => {
    return KOKURIKULER_FORMS.filter(
      (form) => !activities.some((a) => normalizeKokurikulerForm(a.activityForm) === form)
    ).length;
  }, [activities]);

  const toggleParticipant = (studentId: number) => {
    if (!canManageActiveActivity || !activeActivity) return;
    const usedName = effectiveClassActivityName || activeActivity.name;
    setDrafts((prev) => {
      const curr = prev[studentId] ?? {
        active: false,
        predicate: 'Baik',
        description: defaultDescriptionFor(usedName, activeActivity.activityForm, 'Baik'),
      };
      const nextActive = !curr.active;
      const masterDefault = defaultDescriptionFor(
        activeActivity.name,
        activeActivity.activityForm,
        curr.predicate
      );
      const needsThemeSync =
        nextActive && (!curr.description.trim() || curr.description === masterDefault);
      return {
        ...prev,
        [studentId]: {
          ...curr,
          active: nextActive,
          description: needsThemeSync
            ? defaultDescriptionFor(usedName, activeActivity.activityForm, curr.predicate)
            : curr.description,
        },
      };
    });
  };

  const updateParticipantField = (
    studentId: number,
    patch: Partial<Pick<ParticipantDraft, 'predicate' | 'description'>>
  ) => {
    if (!canManageActiveActivity || !activeActivity) return;
    const usedName = effectiveClassActivityName || activeActivity.name;
    setDrafts((prev) => {
      const curr = prev[studentId] ?? {
        active: true,
        predicate: 'Baik',
        description: '',
      };
      const nextPredicate = patch.predicate ?? curr.predicate;
      const shouldUpdateDesc =
        patch.predicate !== undefined &&
        patch.description === undefined &&
        (!curr.description.trim() ||
          curr.description.includes(activeActivity.name) ||
          curr.description.includes(usedName));
      return {
        ...prev,
        [studentId]: {
          ...curr,
          ...patch,
          description: shouldUpdateDesc
            ? defaultDescriptionFor(usedName, activeActivity.activityForm, nextPredicate)
            : (patch.description ?? curr.description),
        },
      };
    });
  };

  const handleToggleAllFiltered = (checkAll: boolean) => {
    if (!canManageActiveActivity || !activeActivity) return;
    const usedName = effectiveClassActivityName || activeActivity.name;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const st of filteredStudents) {
        const curr = next[st.id] ?? {
          active: false,
          predicate: 'Baik',
          description: defaultDescriptionFor(usedName, activeActivity.activityForm, 'Baik'),
        };
        const masterDefault = defaultDescriptionFor(
          activeActivity.name,
          activeActivity.activityForm,
          curr.predicate
        );
        const needsThemeSync =
          checkAll && (!curr.description.trim() || curr.description === masterDefault);
        next[st.id] = {
          ...curr,
          active: checkAll,
          description: needsThemeSync
            ? defaultDescriptionFor(usedName, activeActivity.activityForm, curr.predicate)
            : curr.description,
        };
      }
      return next;
    });
  };

  const handleApplyBulkPredicate = () => {
    if (!canManageActiveActivity || !activeActivity) return;
    const usedName = effectiveClassActivityName || activeActivity.name;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const st of filteredStudents) {
        const curr = next[st.id];
        if (curr?.active) {
          next[st.id] = {
            ...curr,
            predicate: bulkPredicate,
            description: defaultDescriptionFor(
              usedName,
              activeActivity.activityForm,
              bulkPredicate
            ),
          };
        }
      }
      return next;
    });
  };

  const handleRefreshDescriptionsWithClassTheme = () => {
    if (!canManageActiveActivity || !activeActivity) return;
    const usedName = effectiveClassActivityName || activeActivity.name;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const st of filteredStudents) {
        const curr = next[st.id];
        if (curr) {
          next[st.id] = {
            ...curr,
            description: defaultDescriptionFor(
              usedName,
              activeActivity.activityForm,
              curr.predicate || 'Baik'
            ),
          };
        }
      }
      return next;
    });
  };

  const scopeTargetStudents = useMemo(() => {
    if (selectedClassId !== 'all') {
      return activityEligibleStudents.filter((s) => s.classId === selectedClassId);
    }
    return activityEligibleStudents;
  }, [activityEligibleStudents, selectedClassId]);

  const scopeCheckedCount = useMemo(
    () => scopeTargetStudents.filter((st) => drafts[st.id]?.active).length,
    [scopeTargetStudents, drafts]
  );

  const selectedClassObj = useMemo(
    () => (selectedClassId === 'all' ? null : scopedClasses.find((c) => c.id === selectedClassId) ?? null),
    [scopedClasses, selectedClassId]
  );

  const handleSaveEntries = async () => {
    if (!activeActivity || !canManageActiveActivity) return;
    setSavingEntries(true);
    setFeedback(null);
    try {
      const usedName = effectiveClassActivityName || activeActivity.name;
      const participants: Array<{
        studentId: number;
        predicate: string;
        description: string;
        activityName: string;
      }> = [];
      for (const st of scopeTargetStudents) {
        const d = drafts[st.id];
        if (d?.active) {
          participants.push({
            studentId: st.id,
            predicate: d.predicate || 'Baik',
            activityName: usedName,
            description:
              d.description.trim() ||
              defaultDescriptionFor(
                usedName,
                activeActivity.activityForm,
                d.predicate || 'Baik'
              ),
          });
        }
      }
      const scopedClassId = selectedClassId !== 'all' ? selectedClassId : null;
      await onSaveActivityEntries(activeActivity.id, participants, scopedClassId, {
        activityName: usedName,
        replaceOtherForms,
      });
      setFeedback({
        type: 'ok',
        text: `Berhasil menyimpan ${participants.length} penilaian kokurikuler "${usedName}"${
          selectedClassObj ? ` untuk Kelas ${selectedClassObj.name}` : ''
        }.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan penilaian kokurikuler.',
      });
    } finally {
      setSavingEntries(false);
    }
  };

  const handleSaveStudentAllForms = async () => {
    if (!activeStudent || !canEditByStudent) return;
    setSavingStudentEntries(true);
    setFeedback(null);
    try {
      const items = KOKURIKULER_FORMS.map((form) => {
        const d = studentFormDrafts[form];
        if (!d || !d.enabled) return null;
        return {
          activityId: d.activityId,
          activityForm: form,
          activityName: d.activityName.trim() || form,
          predicate: d.predicate || 'Baik',
          description:
            d.description.trim() ||
            defaultDescriptionFor(d.activityName.trim() || form, form, d.predicate || 'Baik'),
        };
      }).filter((x): x is NonNullable<typeof x> => x !== null);

      await onSaveStudentEntries(activeStudent.id, items);
      setFeedback({
        type: 'ok',
        text: `Nilai 3 Bentuk Kokurikuler untuk ${activeStudent.fullName} berhasil disimpan (${items.length} bentuk aktif).`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan kokurikuler siswa.',
      });
    } finally {
      setSavingStudentEntries(false);
    }
  };

  const handleSeedDefaultsClick = async () => {
    setSeedingDefaults(true);
    setFeedback(null);
    try {
      await onSeedDefaults();
      setFeedback({
        type: 'ok',
        text: '3 Bentuk Kegiatan Kokurikuler default berhasil ditambahkan.',
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuat 3 bentuk kegiatan awal.',
      });
    } finally {
      setSeedingDefaults(false);
    }
  };

  const openNewActivityModal = () => {
    setEditingActivity(null);
    setActForm(KOKURIKULER_FORMS[0]);
    setActName('');
    setActCoachId('');
    setActDescription('');
    setShowActivityModal(true);
  };

  const openEditActivityModal = (act: KokurikulerActivity) => {
    setEditingActivity(act);
    setActForm(normalizeKokurikulerForm(act.activityForm));
    setActName(act.name);
    setActCoachId(act.coachMemberId ? String(act.coachMemberId) : '');
    setActDescription(act.description);
    setShowActivityModal(true);
  };

  const handleSubmitActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actName.trim()) return;
    setSavingActivity(true);
    setFeedback(null);
    try {
      const coachMemberId = actCoachId ? Number(actCoachId) : null;
      if (editingActivity) {
        await onUpdateActivity(editingActivity.id, {
          activityForm: actForm,
          name: actName.trim(),
          coachMemberId,
          description: actDescription.trim(),
        });
      } else {
        await onCreateActivity({
          activityForm: actForm,
          name: actName.trim(),
          coachMemberId,
          description: actDescription.trim(),
          sortOrder: activities.length + 1,
        });
      }
      setShowActivityModal(false);
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan kegiatan kokurikuler.',
      });
    } finally {
      setSavingActivity(false);
    }
  };

  const coachMember = activeActivity?.coachMemberId
    ? members.find((m) => m.id === activeActivity.coachMemberId)
    : undefined;

  const activeStudentIdx = activeStudent
    ? editableStudents.findIndex((s) => s.id === activeStudent.id)
    : -1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Kokurikuler (3 Bentuk Kegiatan)
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Kelola dan nilai 3 bentuk kegiatan kokurikuler resmi: Pembelajaran Kolaboratif Lintas Disiplin Ilmu, Gerakan 7 Kebiasaan Anak Indonesia Hebat (7KAIH), dan Cara Lainnya (Proyek / Budaya Sekolah). Saat cetak Rapor A4, hanya 1 kegiatan yang dipilih yang akan ditampilkan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canEditByStudent && (
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('activity')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'activity'
                    ? 'bg-white text-blue-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Bentuk / Kegiatan
              </button>
              <button
                type="button"
                onClick={() => setViewMode('student')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'student'
                    ? 'bg-white text-blue-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                3 Bentuk Per Murid
              </button>
            </div>
          )}

          {currentMember.isAdmin && missingDefaultFormsCount > 0 && (
            <button
              type="button"
              onClick={handleSeedDefaultsClick}
              disabled={seedingDefaults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {seedingDefaults ? 'Menyiapkan...' : 'Lengkapi 3 Bentuk Default'}
            </button>
          )}

          {currentMember.isAdmin && (
            <button
              type="button"
              onClick={openNewActivityModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Kegiatan
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan 3 Bentuk Kegiatan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {KOKURIKULER_FORMS.map((form, idx) => {
          const matchingActivities = activities.filter(
            (a) => normalizeKokurikulerForm(a.activityForm) === form
          );
          const matchingEntriesCount = entries.filter(
            (e) => normalizeKokurikulerForm(e.activityForm) === form
          ).length;
          return (
            <div
              key={form}
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block text-[11px] font-bold text-blue-800 uppercase tracking-wide">
                    Bentuk {idx + 1}
                  </span>
                  <h2 className="text-sm font-bold text-slate-950 mt-0.5 leading-snug">{form}</h2>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md shrink-0">
                  {matchingEntriesCount} nilai
                </span>
              </div>
              <div className="text-xs text-slate-500">
                {matchingActivities.length > 0 ? (
                  <span>
                    Kegiatan: <strong className="text-slate-800">{matchingActivities.map((a) => a.name).join(', ')}</strong>
                  </span>
                ) : (
                  <span className="italic">Belum ada master kegiatan untuk bentuk ini.</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {viewMode === 'activity' ? (
        <>
          {/* Activity Selector */}
          {activities.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <Compass className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">
                Belum Ada Kegiatan Kokurikuler
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {currentMember.isAdmin
                  ? 'Klik tombol "Lengkapi 3 Bentuk Default" atau "Tambah Kegiatan" untuk mulai menyiapkan penilaian kokurikuler.'
                  : 'Hubungi Admin Sekolah untuk menyiapkan master 3 bentuk kegiatan kokurikuler atau menugaskan Anda sebagai koordinator.'}
              </p>
            </div>
          ) : (
            <>
              {/* Langkah 1: Pilih Bentuk & Kegiatan */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-blue-800">
                      Langkah 1 · Pilih Kegiatan Kokurikuler
                    </span>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pilih bentuk dan kegiatan kokurikuler terlebih dahulu sebelum mengisi nilai per kelas.
                    </p>
                  </div>

                  {activeActivity && currentMember.isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditActivityModal(activeActivity)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit &amp; Koordinator
                      </button>
                      {confirmDeleteId === activeActivity.id ? (
                        <button
                          type="button"
                          disabled={deletingActivityId === activeActivity.id}
                          onClick={async () => {
                            setDeletingActivityId(activeActivity.id);
                            try {
                              await onDeleteActivity(activeActivity.id);
                              setConfirmDeleteId(null);
                            } finally {
                              setDeletingActivityId(null);
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60"
                        >
                          {deletingActivityId === activeActivity.id ? 'Menghapus...' : 'Konfirmasi Hapus?'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(activeActivity.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activities.map((act) => {
                    const selected = act.id === selectedActivityId;
                    const count = entries.filter(
                      (e) =>
                        e.activityId === act.id ||
                        e.activityName.trim().toLowerCase() === act.name.trim().toLowerCase()
                    ).length;
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => setSelectedActivityId(act.id)}
                        className={`text-left px-3.5 py-2 rounded-lg border transition-colors ${
                          selected
                            ? 'bg-blue-800 text-white border-blue-800'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <Compass className="w-3.5 h-3.5 shrink-0" />
                          <span>{act.name}</span>
                          <span
                            className={`font-mono tabular-nums text-[11px] ${
                              selected ? 'text-blue-100' : 'text-slate-500'
                            }`}
                          >
                            ({count})
                          </span>
                        </div>
                        <div
                          className={`text-[10.5px] mt-0.5 ${
                            selected ? 'text-blue-100' : 'text-slate-500'
                          }`}
                        >
                          {getFormShortBadge(act.activityForm)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeActivity && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
                    <div className="space-y-0.5">
                      <div>
                        <span className="font-semibold text-blue-900">
                          {normalizeKokurikulerForm(activeActivity.activityForm)}
                        </span>{' '}
                        · <span className="font-semibold text-slate-900">{activeActivity.name}</span>
                      </div>
                      {activeActivity.description && (
                        <p className="text-slate-500">{activeActivity.description}</p>
                      )}
                    </div>
                    <div className="shrink-0">
                      Koordinator:{' '}
                      <span className="font-semibold text-slate-900">
                        {coachMember ? coachMember.name : 'Wali Kelas / Admin'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Langkah 2: Pilih Kelas & Isi Nilai */}
              {activeActivity && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wide text-blue-800">
                          Langkah 2 · Pilih Kelas &amp; Isi Penilaian
                        </span>
                        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg mt-1.5">
                          {scopedClasses.map((cls) => {
                            const count = activityEligibleStudents.filter(
                              (s) => s.classId === cls.id
                            ).length;
                            const filledInClass = activityEligibleStudents.filter(
                              (s) => s.classId === cls.id && drafts[s.id]?.active
                            ).length;
                            return (
                              <button
                                key={cls.id}
                                type="button"
                                onClick={() => setSelectedClassId(cls.id)}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                                  selectedClassId === cls.id
                                    ? 'bg-white text-blue-900 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Kelas {cls.name} ({filledInClass}/{count})
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setSelectedClassId('all')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                              selectedClassId === 'all'
                                ? 'bg-white text-slate-950 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {currentMember.isAdmin ? 'Semua Kelas' : 'Semua Kelas Saya'} (
                            {activityEligibleStudents.length})
                          </button>
                        </div>
                      </div>

                      <div className="relative w-full sm:w-64 self-end">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Cari nama atau NISN murid..."
                          className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                        />
                      </div>
                    </div>

                    {/* Nama Kegiatan / Tema khusus per kelas (sama atau beda per kelas) */}
                    {canManageActiveActivity && (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="class-activity-name-input"
                            className="text-xs font-semibold text-slate-800"
                          >
                            Nama Kegiatan / Tema untuk{' '}
                            {selectedClassObj
                              ? `Kelas ${selectedClassObj.name}`
                              : 'Semua Kelas Tampil'}
                          </label>
                          <div className="flex flex-wrap items-center gap-2">
                            {classActivityName.trim() !== activeActivity.name.trim() && (
                              <button
                                type="button"
                                onClick={() => setClassActivityName(activeActivity.name)}
                                className="text-[11px] font-semibold text-slate-600 hover:text-slate-950 hover:underline"
                              >
                                Samakan dengan Master
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleRefreshDescriptionsWithClassTheme}
                              className="px-2.5 py-1 text-[11px] font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md"
                            >
                              Perbarui Deskripsi Sesuai Tema Ini
                            </button>
                          </div>
                        </div>
                        <input
                          id="class-activity-name-input"
                          type="text"
                          value={classActivityName}
                          onChange={(e) => setClassActivityName(e.target.value)}
                          placeholder={activeActivity.name}
                          className="w-full px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                        />
                        <p className="text-[11px] text-slate-500">
                          Ubah nama kegiatan/tema di atas jika kegiatan di{' '}
                          {selectedClassObj ? `Kelas ${selectedClassObj.name}` : 'kelas ini'} berbeda
                          dengan kelas lain, atau biarkan sama bila kegiatannya seragam.
                        </p>
                      </div>
                    )}

                    {canManageActiveActivity && (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleAllFiltered(true)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                            >
                              Centang Semua Tampil
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleAllFiltered(false)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                            >
                              Lepas Centang
                            </button>
                            <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                              <select
                                value={bulkPredicate}
                                onChange={(e) => setBulkPredicate(e.target.value)}
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                              >
                                <option value="Sangat Baik">Sangat Baik</option>
                                <option value="Baik">Baik</option>
                                <option value="Cukup">Cukup</option>
                                <option value="Kurang">Kurang</option>
                              </select>
                              <button
                                type="button"
                                onClick={handleApplyBulkPredicate}
                                className="px-2.5 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md"
                              >
                                Terapkan ke Tercentang
                              </button>
                            </div>
                          </div>

                          <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={replaceOtherForms}
                              onChange={(e) => setReplaceOtherForms(e.target.checked)}
                              className="rounded border-slate-300 text-blue-800"
                            />
                            <span>
                              Jadikan 1 pilihan utama murid tercentang (ganti pilihan kokurikuler lain agar saat cetak tampil 1 saja)
                            </span>
                          </label>
                        </div>

                        <button
                          type="button"
                          onClick={handleSaveEntries}
                          disabled={savingEntries}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60 whitespace-nowrap"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {savingEntries
                            ? 'Menyimpan...'
                            : selectedClassObj
                            ? `Simpan Kelas ${selectedClassObj.name} (${scopeCheckedCount} Murid)`
                            : `Simpan Nilai (${scopeCheckedCount} Murid)`}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                          <th className="px-4 py-3 w-16 text-center">Pilih</th>
                          <th className="px-4 py-3">Peserta Didik</th>
                          <th className="px-3 py-3 w-24">Kelas</th>
                          <th className="px-3 py-3 w-40">Predikat</th>
                          <th className="px-4 py-3">Deskripsi Capaian Kokurikuler di Rapor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredStudents.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                              Tidak ada peserta didik yang sesuai dengan filter.
                            </td>
                          </tr>
                        ) : (
                          filteredStudents.map((st) => {
                            const draft = drafts[st.id] ?? {
                              active: false,
                              predicate: 'Baik',
                              description: '',
                            };
                            const otherEntry = entries.find(
                              (e) =>
                                e.studentId === st.id &&
                                e.activityId !== activeActivity.id &&
                                e.activityName.trim().toLowerCase() !==
                                  activeActivity.name.trim().toLowerCase()
                            );
                            const currentSavedSame = entries.find(
                              (e) =>
                                e.studentId === st.id &&
                                (e.activityId === activeActivity.id ||
                                  e.activityName.trim().toLowerCase() ===
                                    activeActivity.name.trim().toLowerCase())
                            );
                            return (
                              <tr
                                key={st.id}
                                className={draft.active ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'}
                              >
                                <td className="px-4 py-3 text-center">
                                  <button
                                    type="button"
                                    disabled={!canManageActiveActivity}
                                    onClick={() => toggleParticipant(st.id)}
                                    aria-label={`Pilih ${st.fullName}`}
                                    className={`w-6 h-6 inline-flex items-center justify-center rounded border transition-colors ${
                                      draft.active
                                        ? 'bg-blue-800 border-blue-800 text-white'
                                        : 'bg-white border-slate-300 text-transparent hover:border-blue-600'
                                    } disabled:opacity-50`}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="font-semibold text-slate-900">{st.fullName}</div>
                                  <div className="text-xs font-mono tabular-nums text-slate-500">
                                    NISN {st.nisn}
                                  </div>
                                  {currentSavedSame?.activityName &&
                                    currentSavedSame.activityName.trim() !==
                                      effectiveClassActivityName && (
                                      <div className="text-[11px] text-blue-800 mt-0.5">
                                        Tema tersimpan: {currentSavedSame.activityName}
                                      </div>
                                    )}
                                  {otherEntry && (
                                    <div className="text-[11px] text-amber-700 mt-0.5">
                                      Terpilih di kegiatan lain: {otherEntry.activityName}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-3 text-xs font-semibold text-slate-700">
                                  {st.className}
                                </td>
                                <td className="px-3 py-3">
                                  <select
                                    value={draft.predicate}
                                    disabled={!draft.active || !canManageActiveActivity}
                                    onChange={(e) =>
                                      updateParticipantField(st.id, { predicate: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800 disabled:bg-slate-100 disabled:text-slate-400"
                                  >
                                    <option value="Sangat Baik">Sangat Baik</option>
                                    <option value="Baik">Baik</option>
                                    <option value="Cukup">Cukup</option>
                                    <option value="Kurang">Kurang</option>
                                  </select>
                                </td>
                                <td className="px-4 py-3">
                                  <input
                                    type="text"
                                    value={draft.description}
                                    disabled={!draft.active || !canManageActiveActivity}
                                    onChange={(e) =>
                                      updateParticipantField(st.id, { description: e.target.value })
                                    }
                                    placeholder={
                                      draft.active
                                        ? 'Deskripsi capaian kokurikuler murid...'
                                        : 'Centang kolom Pilih untuk mengisi nilai'
                                    }
                                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800 disabled:bg-slate-100 disabled:text-slate-400"
                                  />
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        /* Mode 2: Input 3 Bentuk Kokurikuler Per Murid */
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Filter Kelas
                </label>
                <select
                  value={studentClassFilter}
                  onChange={(e) =>
                    setStudentClassFilter(
                      e.target.value === 'all' ? 'all' : Number(e.target.value)
                    )
                  }
                  className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Semua Kelas</option>
                  {scopedClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      Kelas {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Pilih Peserta Didik
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeStudentIdx <= 0}
                    onClick={() =>
                      activeStudentIdx > 0 &&
                      setSelectedStudentId(editableStudents[activeStudentIdx - 1].id)
                    }
                    className="p-2 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    title="Murid sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <select
                    value={activeStudent?.id ?? ''}
                    onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                    className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white min-w-[260px]"
                  >
                    {editableStudents.map((st) => (
                      <option key={st.id} value={st.id}>
                        [{st.className}] {st.fullName} — NISN {st.nisn}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={
                      activeStudentIdx === -1 ||
                      activeStudentIdx >= editableStudents.length - 1
                    }
                    onClick={() =>
                      activeStudentIdx >= 0 &&
                      activeStudentIdx < editableStudents.length - 1 &&
                      setSelectedStudentId(editableStudents[activeStudentIdx + 1].id)
                    }
                    className="p-2 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    title="Murid berikutnya"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {activeStudent && (
              <button
                type="button"
                onClick={handleSaveStudentAllForms}
                disabled={savingStudentEntries}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {savingStudentEntries
                  ? 'Menyimpan...'
                  : 'Simpan 3 Bentuk Kokurikuler Murid'}
              </button>
            )}
          </div>

          {!activeStudent ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Belum ada peserta didik pada filter kelas yang dipilih.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {KOKURIKULER_FORMS.map((form, idx) => {
                const d = studentFormDrafts[form] ?? {
                  enabled: false,
                  activityId: null,
                  activityName: form,
                  predicate: 'Baik',
                  description: '',
                };
                const matchingMaster = activities.filter(
                  (a) => normalizeKokurikulerForm(a.activityForm) === form
                );
                return (
                  <div
                    key={form}
                    className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                      d.enabled ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wide text-blue-800">
                            Bentuk {idx + 1}
                          </span>
                          <h3 className="text-sm font-bold text-slate-950 leading-snug mt-0.5">
                            {form}
                          </h3>
                        </div>
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={d.enabled}
                            onChange={(e) =>
                              setStudentFormDrafts((prev) => ({
                                ...prev,
                                [form]: { ...d, enabled: e.target.checked },
                              }))
                            }
                            className="rounded border-slate-300 text-blue-800"
                          />
                          <span>Dinilai</span>
                        </label>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Nama Kegiatan / Tema
                        </label>
                        {matchingMaster.length > 0 ? (
                          <select
                            value={d.activityId ? String(d.activityId) : ''}
                            disabled={!d.enabled}
                            onChange={(e) => {
                              const picked = matchingMaster.find(
                                (a) => a.id === Number(e.target.value)
                              );
                              setStudentFormDrafts((prev) => ({
                                ...prev,
                                [form]: {
                                  ...d,
                                  activityId: picked?.id ?? null,
                                  activityName: picked?.name ?? d.activityName,
                                },
                              }));
                            }}
                            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 mb-2"
                          >
                            {matchingMaster.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                            <option value="">-- Kustom / Tulis Manual --</option>
                          </select>
                        ) : null}
                        <input
                          type="text"
                          value={d.activityName}
                          disabled={!d.enabled}
                          onChange={(e) =>
                            setStudentFormDrafts((prev) => ({
                              ...prev,
                              [form]: { ...d, activityName: e.target.value },
                            }))
                          }
                          placeholder="Nama kegiatan atau tema..."
                          className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Predikat
                        </label>
                        <select
                          value={d.predicate}
                          disabled={!d.enabled}
                          onChange={(e) =>
                            setStudentFormDrafts((prev) => ({
                              ...prev,
                              [form]: {
                                ...d,
                                predicate: e.target.value,
                                description: defaultDescriptionFor(
                                  d.activityName || form,
                                  form,
                                  e.target.value
                                ),
                              },
                            }))
                          }
                          className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                        >
                          <option value="Sangat Baik">Sangat Baik</option>
                          <option value="Baik">Baik</option>
                          <option value="Cukup">Cukup</option>
                          <option value="Kurang">Kurang</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Deskripsi Capaian di Rapor
                        </label>
                        <textarea
                          rows={3}
                          value={d.description}
                          disabled={!d.enabled}
                          onChange={(e) =>
                            setStudentFormDrafts((prev) => ({
                              ...prev,
                              [form]: { ...d, description: e.target.value },
                            }))
                          }
                          placeholder="Deskripsi capaian kokurikuler..."
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[11px] text-slate-500">
                      <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {d.enabled
                          ? 'Dipilih untuk dicetak pada bagian B. Kokurikuler di Rapor A4.'
                          : 'Tidak dipilih (tidak tampil saat cetak rapor).'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal Tambah / Edit Kegiatan Kokurikuler (Admin) */}
      {showActivityModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">
                {editingActivity ? 'Edit Kegiatan Kokurikuler' : 'Tambah Kegiatan Kokurikuler'}
              </h2>
              <button
                type="button"
                onClick={() => setShowActivityModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitActivity} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bentuk Kegiatan Kokurikuler (3 Bentuk Resmi)
                </label>
                <select
                  value={actForm}
                  onChange={(e) => setActForm(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                >
                  {KOKURIKULER_FORMS.map((f, idx) => (
                    <option key={f} value={f}>
                      {idx + 1}. {f}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Kegiatan / Tema Kokurikuler
                </label>
                <input
                  type="text"
                  required
                  value={actName}
                  onChange={(e) => setActName(e.target.value)}
                  placeholder="Contoh: Proyek Ekologi Lintas Mapel / Pembiasaan 7KAIH"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Koordinator / Penanggung Jawab (Opsional)
                </label>
                <select
                  value={actCoachId}
                  onChange={(e) => setActCoachId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                >
                  <option value="">-- Dinilai Admin / Wali Kelas Masing-Masing --</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.email})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Jika dipilih, guru tersebut dapat langsung menilai kegiatan ini untuk seluruh kelas, selain Wali Kelas per rombelnya.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Deskripsi Singkat Kegiatan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={actDescription}
                  onChange={(e) => setActDescription(e.target.value)}
                  placeholder="Tujuan dan ruang lingkup kegiatan kokurikuler..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowActivityModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingActivity}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
                >
                  {savingActivity ? 'Menyimpan...' : 'Simpan Kegiatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
