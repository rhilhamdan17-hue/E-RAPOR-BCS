import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ListChecks,
  Lock,
  Save,
  Wand2,
} from 'lucide-react';
import {
  CurrentMember,
  Grade,
  LearningCompetency,
  LearningObjective,
  SchoolClass,
  Student,
  Subject,
  buildDescriptionFromSingleScoreAndCpTp,
  formatIndonesianScore,
  getScoreBandInfo,
} from '../types/rapor';
import { useActionFeedback } from '../context/ActionFeedbackContext';
import { PortalRoleMode } from './AuthPortal';

interface GradeInputTabProps {
  activeRoleView?: PortalRoleMode;
  currentMember: CurrentMember;
  classes: SchoolClass[];
  students: Student[];
  subjects: Subject[];
  learningCompetencies: LearningCompetency[];
  learningObjectives: LearningObjective[];
  grades: Grade[];
  initialClassId?: number;
  initialSubjectId?: number;
  onSaveGrades: (items: Grade[]) => Promise<void>;
  onOpenCpTp?: (subjectId: number) => void;
}

interface EditableRow {
  studentId: number;
  subjectId: number;
  finalScore: number;
  predicate: string;
  competencyAchieved: string;
  competencyNeedsHelp: string;
  selectedTpIds: number[];
}

function parseIdArray(raw?: string): number[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isInteger) : [];
  } catch {
    return [];
  }
}

export const GradeInputTab: React.FC<GradeInputTabProps> = ({
  activeRoleView,
  currentMember,
  classes,
  students,
  subjects,
  learningCompetencies,
  learningObjectives,
  grades,
  initialClassId,
  initialSubjectId,
  onSaveGrades,
  onOpenCpTp,
}) => {
  const { notifySuccess } = useActionFeedback();

  const availableClasses = useMemo(() => {
    if (currentMember.isAdmin) return classes;
    if (activeRoleView === 'wali') {
      const homeroomOnly = classes.filter((c) => currentMember.homeroomClassIds.includes(c.id));
      return homeroomOnly.length > 0 ? homeroomOnly : classes;
    }
    const editable = classes.filter(
      (c) =>
        currentMember.homeroomClassIds.includes(c.id) ||
        currentMember.assignments.some((a) => a.classId === c.id)
    );
    return editable.length > 0 ? editable : classes;
  }, [classes, currentMember, activeRoleView]);

  const [selectedClassId, setSelectedClassId] = useState<number>(
    initialClassId || availableClasses[0]?.id || 0
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(
    initialSubjectId || subjects[0]?.id || 0
  );
  const [rows, setRows] = useState<Record<number, EditableRow>>({});
  const [expandedStudentTpId, setExpandedStudentTpId] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (initialClassId && availableClasses.some((c) => c.id === initialClassId)) {
      setSelectedClassId(initialClassId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialClassId]);

  useEffect(() => {
    if (
      availableClasses.length > 0 &&
      !availableClasses.some((c) => c.id === selectedClassId)
    ) {
      setSelectedClassId(availableClasses[0].id);
    }
  }, [availableClasses, selectedClassId]);

  const classSubjects = useMemo(() => {
    if (currentMember.isAdmin) return subjects;
    const isHomeroom = currentMember.homeroomClassIds.includes(selectedClassId);
    if (isHomeroom) return subjects;
    const taughtIds = new Set(
      currentMember.assignments
        .filter((a) => a.classId === selectedClassId)
        .map((a) => a.subjectId)
    );
    return subjects.filter((s) => taughtIds.has(s.id));
  }, [subjects, currentMember, selectedClassId]);

  useEffect(() => {
    if (initialSubjectId && classSubjects.some((s) => s.id === initialSubjectId)) {
      setSelectedSubjectId(initialSubjectId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSubjectId]);

  useEffect(() => {
    if (
      classSubjects.length > 0 &&
      !classSubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(classSubjects[0].id);
    }
  }, [classSubjects, selectedSubjectId]);

  const activeClass = availableClasses.find((c) => c.id === selectedClassId);
  const activeSubject = classSubjects.find((s) => s.id === selectedSubjectId);

  const canEditSelected = useMemo(() => {
    if (!activeSubject || !activeClass) return false;
    if (currentMember.isAdmin) return true;
    if (currentMember.homeroomClassIds.includes(activeClass.id)) return true;
    return currentMember.assignments.some(
      (a) => a.subjectId === activeSubject.id && a.classId === activeClass.id
    );
  }, [currentMember, activeSubject, activeClass]);

  const canManageCpTp = useMemo(() => {
    if (!activeSubject) return false;
    if (currentMember.isAdmin) return true;
    return currentMember.assignments.some((a) => a.subjectId === activeSubject.id);
  }, [currentMember, activeSubject]);

  const isHomeroomRepairMode = useMemo(() => {
    if (!activeClass || !activeSubject || currentMember.isAdmin) return false;
    const isHomeroom = currentMember.homeroomClassIds.includes(activeClass.id);
    const isAssignedTeacher = currentMember.assignments.some(
      (a) => a.subjectId === activeSubject.id && a.classId === activeClass.id
    );
    return isHomeroom && (activeRoleView === 'wali' || !isAssignedTeacher);
  }, [activeClass, activeSubject, currentMember, activeRoleView]);

  const classStudents = useMemo(
    () => students.filter((s) => s.classId === selectedClassId),
    [students, selectedClassId]
  );

  // Filter CP & TP relevant to active subject and active class phase
  const relevantCps = useMemo(() => {
    if (!activeSubject) return [];
    const allSubjCps = learningCompetencies.filter((cp) => cp.subjectId === activeSubject.id);
    const matching = allSubjCps.filter(
      (cp) => cp.phase === 'Semua' || !activeClass?.phase || cp.phase === activeClass.phase
    );
    return matching.length > 0 ? matching : allSubjCps;
  }, [activeSubject, activeClass, learningCompetencies]);

  const availableObjectives = useMemo(() => {
    if (!activeSubject) return [];
    const matchingCpIds = new Set(relevantCps.map((cp) => cp.id));
    const allSubjTps = learningObjectives.filter((tp) => tp.subjectId === activeSubject.id);
    const filtered = allSubjTps.filter((tp) => matchingCpIds.has(tp.competencyId));
    return filtered.length > 0 ? filtered : allSubjTps;
  }, [activeSubject, relevantCps, learningObjectives]);

  const availableObjectiveKey = availableObjectives.map((t) => t.id).join(',');

  useEffect(() => {
    if (!activeSubject) return;
    const validObjIds = new Set(availableObjectives.map((t) => t.id));
    const allObjIds = availableObjectives.map((t) => t.id);
    const map: Record<number, EditableRow> = {};

    classStudents.forEach((st) => {
      const existing = grades.find(
        (g) => g.studentId === st.id && g.subjectId === activeSubject.id
      );
      const savedAchieved = existing
        ? parseIdArray(existing.achievedTpIds).filter((id) => validObjIds.has(id))
        : [];
      const savedNeedsHelp = existing
        ? parseIdArray(existing.needsHelpTpIds).filter((id) => validObjIds.has(id))
        : [];
      const hasSavedTpSelection =
        savedAchieved.length > 0 || savedNeedsHelp.length > 0;

      const initialSelectedTpIds = hasSavedTpSelection ? savedAchieved : allObjIds;

      map[st.id] = existing
        ? {
            studentId: st.id,
            subjectId: activeSubject.id,
            finalScore: existing.finalScore,
            predicate: getScoreBandInfo(existing.finalScore).predicate,
            competencyAchieved: existing.competencyAchieved,
            competencyNeedsHelp: existing.competencyNeedsHelp,
            selectedTpIds: initialSelectedTpIds,
          }
        : {
            studentId: st.id,
            subjectId: activeSubject.id,
            finalScore: 0,
            predicate: 'D',
            competencyAchieved: '',
            competencyNeedsHelp: '',
            selectedTpIds: allObjIds,
          };
    });
    setRows(map);
    setExpandedStudentTpId(null);
    setDirty(false);
    setFeedback(null);
  }, [activeSubject?.id, selectedClassId, classStudents, grades, availableObjectiveKey]);

  const handleFinalScoreChange = (student: Student, rawVal: string) => {
    if (!activeSubject || !canEditSelected) return;
    const score = Math.max(0, Math.min(100, Math.round(Number(rawVal) || 0)));
    const band = getScoreBandInfo(score);

    setRows((prev) => {
      const curr = prev[student.id];
      if (!curr) return prev;
      const desc = buildDescriptionFromSingleScoreAndCpTp(
        student.fullName,
        score,
        activeSubject,
        relevantCps,
        availableObjectives,
        curr.selectedTpIds,
        true
      );
      return {
        ...prev,
        [student.id]: {
          ...curr,
          finalScore: score,
          predicate: band.predicate,
          competencyAchieved: desc.achieved,
          competencyNeedsHelp: desc.needsHelp,
        },
      };
    });
    setDirty(true);
    setFeedback(null);
  };

  const toggleStudentTp = (student: Student, tpId: number) => {
    if (!activeSubject || !canEditSelected) return;
    setRows((prev) => {
      const curr = prev[student.id];
      if (!curr) return prev;

      const nextIds = curr.selectedTpIds.includes(tpId)
        ? curr.selectedTpIds.filter((id) => id !== tpId)
        : [...curr.selectedTpIds, tpId];

      const desc = buildDescriptionFromSingleScoreAndCpTp(
        student.fullName,
        curr.finalScore,
        activeSubject,
        relevantCps,
        availableObjectives,
        nextIds,
        true
      );

      return {
        ...prev,
        [student.id]: {
          ...curr,
          selectedTpIds: nextIds,
          competencyAchieved: desc.achieved,
          competencyNeedsHelp: desc.needsHelp,
        },
      };
    });
    setDirty(true);
    setFeedback(null);
  };

  const setAllStudentTps = (student: Student, selectAll: boolean) => {
    if (!activeSubject || !canEditSelected) return;
    const nextIds = selectAll ? availableObjectives.map((t) => t.id) : [];
    setRows((prev) => {
      const curr = prev[student.id];
      if (!curr) return prev;
      const desc = buildDescriptionFromSingleScoreAndCpTp(
        student.fullName,
        curr.finalScore,
        activeSubject,
        relevantCps,
        availableObjectives,
        nextIds,
        true
      );
      return {
        ...prev,
        [student.id]: {
          ...curr,
          selectedTpIds: nextIds,
          competencyAchieved: desc.achieved,
          competencyNeedsHelp: desc.needsHelp,
        },
      };
    });
    setDirty(true);
    setFeedback(null);
  };

  const updateTextField = (
    studentId: number,
    field: 'competencyAchieved' | 'competencyNeedsHelp',
    value: string
  ) => {
    if (!canEditSelected) return;
    setRows((prev) => {
      const curr = prev[studentId];
      if (!curr) return prev;
      return { ...prev, [studentId]: { ...curr, [field]: value } };
    });
    setDirty(true);
    setFeedback(null);
  };

  const handleRegenerateAllDescriptions = () => {
    if (!activeSubject || !canEditSelected) return;
    setRows((prev) => {
      const next: Record<number, EditableRow> = {};
      for (const st of classStudents) {
        const curr = prev[st.id];
        if (!curr) continue;
        const band = getScoreBandInfo(curr.finalScore);
        const desc = buildDescriptionFromSingleScoreAndCpTp(
          st.fullName,
          curr.finalScore,
          activeSubject,
          relevantCps,
          availableObjectives,
          curr.selectedTpIds,
          true
        );
        next[st.id] = {
          ...curr,
          predicate: band.predicate,
          competencyAchieved: desc.achieved,
          competencyNeedsHelp: desc.needsHelp,
        };
      }
      return next;
    });
    setDirty(true);
    notifySuccess(
      'Deskripsi CP/TP semua murid berhasil disusun ulang. Klik "Simpan Perubahan" untuk menyimpan.'
    );
  };

  const handleSave = async () => {
    if (!activeSubject || !activeClass || !canEditSelected) return;
    setSaving(true);
    setFeedback(null);
    try {
      const allObjIds = availableObjectives.map((t) => t.id);
      const payload: Grade[] = classStudents
        .map((st) => rows[st.id])
        .filter((r): r is EditableRow => Boolean(r))
        .map((r) => {
          const isBelow75 = r.finalScore < 75;
          const achievedIds = isBelow75 ? [] : r.selectedTpIds;
          const needsHelpIds = isBelow75
            ? allObjIds
            : allObjIds.filter((id) => !r.selectedTpIds.includes(id));
          return {
            studentId: r.studentId,
            subjectId: r.subjectId,
            formativeScore: r.finalScore,
            midtermScore: 0,
            finalExamScore: 0,
            finalScore: r.finalScore,
            predicate: getScoreBandInfo(r.finalScore).predicate,
            competencyAchieved: r.competencyAchieved,
            competencyNeedsHelp: r.competencyNeedsHelp,
            tpScores: '{}',
            achievedTpIds: JSON.stringify(achievedIds),
            needsHelpTpIds: JSON.stringify(needsHelpIds),
          };
        });
      await onSaveGrades(payload);
      setDirty(false);
      setFeedback({
        type: 'ok',
        text: `Nilai Akhir Rapor ${activeSubject.name} Kelas ${activeClass.name} (${payload.length} murid) berhasil disimpan.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan nilai.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (availableClasses.length === 0 || subjects.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Belum ada kelas atau mata pelajaran yang ditugaskan untuk akun Anda.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold text-blue-800">
            {isHomeroomRepairMode
              ? 'Wali Kelas · Perbaikan & Penyesuaian Nilai Akhir Rapor'
              : 'Tahap 2 dari 2 · Input 1 Nilai Akhir Rapor & Deskripsi CP/TP Otomatis'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 mt-0.5">
            {isHomeroomRepairMode ? 'Perbaikan & Input Nilai Rapor' : 'Input Nilai Akhir Rapor'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            &lt; 75: Perlu Bimbingan · 75–79: Cukup · 80–89: Baik · 90–100: Sangat Baik
          </p>
        </div>

        {canEditSelected && (
          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenCpTp && canManageCpTp && activeSubject && (
              <button
                type="button"
                onClick={() => onOpenCpTp(activeSubject.id)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <ListChecks className="w-3.5 h-3.5" />
                Tahap 1: Kelola CP &amp; TP ({availableObjectives.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleRegenerateAllDescriptions}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Perbarui Deskripsi CP/TP
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : dirty ? 'Simpan Perubahan' : 'Simpan Nilai'}
            </button>
          </div>
        )}
      </div>

      {/* Selector Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="grade-class-select" className="block text-xs font-semibold text-slate-600 mb-1">
              Tingkatan / Kelas
            </label>
            <select
              id="grade-class-select"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(Number(e.target.value))}
              className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 min-w-[160px]"
            >
              {availableClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  Kelas {cls.name} ({cls.phase})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="subject-select" className="block text-xs font-semibold text-slate-600 mb-1">
              Mata Pelajaran
            </label>
            <select
              id="subject-select"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
              className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 min-w-[260px]"
            >
              {classSubjects.map((subj) => (
                <option key={subj.id} value={subj.id}>
                  {subj.code} — {subj.name}
                </option>
              ))}
            </select>
          </div>

          {activeSubject && (
            <div className="text-xs text-slate-600 pb-2 tabular-nums">
              {relevantCps.length} CP · {availableObjectives.length} TP aktif · {activeSubject.category}
            </div>
          )}
        </div>

        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3 pb-1">
          {!canEditSelected && activeSubject && (
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              Lihat Saja
            </span>
          )}
          {canEditSelected && dirty && (
            <span className="font-semibold text-amber-700">
              Ada perubahan yang belum disimpan
            </span>
          )}
        </div>
      </div>

      {/* Prompt jika Tahap 1 (CP & TP) belum diisi */}
      {availableObjectives.length === 0 && relevantCps.length === 0 && activeSubject && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-amber-950">
                Tahap 1 Belum Terisi: Daftar CP &amp; TP {activeSubject.name} Masih Kosong
              </h2>
              <p className="text-xs text-amber-800 mt-1">
                Masukkan CP dan TP terlebih dahulu agar deskripsi capaian otomatis mengambil materi dari CP dan TP mata pelajaran ini.
              </p>
            </div>
          </div>
          {onOpenCpTp && canManageCpTp && (
            <button
              type="button"
              onClick={() => onOpenCpTp(activeSubject.id)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-amber-800 hover:bg-amber-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Buka Tahap 1: Input CP &amp; TP
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Ringkasan CP & TP Acuan */}
      {availableObjectives.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-900">
              Acuan CP &amp; TP untuk Deskripsi Otomatis ({relevantCps.length} CP · {availableObjectives.length} TP)
            </h2>
            <span className="text-xs text-slate-500">
              Otomatis dipakai saat mengetik Nilai Akhir Rapor
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {availableObjectives.map((tp) => {
              const parentCp = relevantCps.find((c) => c.id === tp.competencyId);
              return (
                <div
                  key={tp.id}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                >
                  <div className="font-mono font-semibold text-slate-900">
                    {tp.code}
                    {parentCp ? ` · ${parentCp.code}` : ''}
                  </div>
                  {parentCp?.element && (
                    <div className="text-[11px] font-semibold text-blue-800 mt-0.5">
                      Elemen: {parentCp.element}
                    </div>
                  )}
                  <div className="text-slate-700 mt-0.5 leading-snug">
                    {tp.description}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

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

      {/* Clean Single-Score Grade Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 w-12 text-center">No</th>
                <th className="px-4 py-3 min-w-[220px]">Peserta Didik</th>
                <th className="px-3 py-3 w-36 text-center">Nilai Akhir Rapor</th>
                <th className="px-3 py-3 w-40 text-center">Predikat &amp; Capaian</th>
                <th className="px-4 py-3 min-w-[380px]">Deskripsi Capaian (dari CP &amp; TP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {classStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada peserta didik di Kelas {activeClass?.name}.
                  </td>
                </tr>
              ) : (
                classStudents.map((st, idx) => {
                  const row = rows[st.id];
                  if (!row || !activeSubject) return null;
                  const band = getScoreBandInfo(row.finalScore);
                  const isTpExpanded = expandedStudentTpId === st.id;
                  const activeTpCount = row.selectedTpIds.length;
                  const allTpUnchecked =
                    availableObjectives.length > 0 && activeTpCount === 0;
                  const effectiveLabel = allTpUnchecked ? 'Perlu Bimbingan' : band.label;

                  const bandColorClass =
                    effectiveLabel === 'Sangat Baik'
                      ? 'text-emerald-700'
                      : effectiveLabel === 'Baik'
                      ? 'text-blue-800'
                      : effectiveLabel === 'Cukup'
                      ? 'text-slate-700'
                      : 'text-red-700';

                  return (
                    <tr key={st.id} className="align-top hover:bg-slate-50/50">
                      <td className="px-4 py-3 text-center font-mono tabular-nums text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{st.fullName}</div>
                        <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                          NIS {st.nis} · NISN {st.nisn}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          disabled={!canEditSelected}
                          value={row.finalScore}
                          onChange={(e) => handleFinalScoreChange(st, e.target.value)}
                          className={`w-24 px-3 py-2 text-center font-mono font-bold tabular-nums text-base border rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none ${
                            row.finalScore < 75 || allTpUnchecked
                              ? 'border-red-300 bg-red-50/40 text-red-900 focus:border-red-600'
                              : 'border-slate-300 bg-white text-slate-950 focus:border-blue-800'
                          }`}
                        />
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                          Rapor: {formatIndonesianScore(row.finalScore)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="font-mono font-bold text-lg text-slate-950">
                          {band.predicate}
                        </div>
                        <div className={`text-xs font-semibold mt-0.5 ${bandColorClass}`}>
                          {effectiveLabel}
                        </div>
                        {allTpUnchecked && (
                          <div className="text-[11px] text-red-600 mt-0.5">
                            0/{availableObjectives.length} TP dicentang
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 space-y-2.5">
                        {availableObjectives.length > 0 && canEditSelected && (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedStudentTpId(isTpExpanded ? null : st.id)
                              }
                              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold hover:underline ${
                                allTpUnchecked ? 'text-red-700' : 'text-blue-800'
                              }`}
                            >
                              <ListChecks className="w-3.5 h-3.5" />
                              Pilih TP yang digunakan ({activeTpCount}/{availableObjectives.length} TP
                              {allTpUnchecked ? ' — Perlu Bimbingan' : ''})
                              {isTpExpanded ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              )}
                            </button>

                            {isTpExpanded && (
                              <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200 text-[11px]">
                                  <span className="text-slate-500">
                                    Centang TP yang tercapai; TP yang tidak dicentang masuk ke perlu bimbingan.
                                  </span>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setAllStudentTps(st, true)}
                                      className="font-semibold text-blue-800 hover:underline"
                                    >
                                      Centang Semua
                                    </button>
                                    <span className="text-slate-300">|</span>
                                    <button
                                      type="button"
                                      onClick={() => setAllStudentTps(st, false)}
                                      className="font-semibold text-red-700 hover:underline"
                                    >
                                      Kosongkan (Perlu Bimbingan)
                                    </button>
                                  </div>
                                </div>
                                <div className="space-y-1.5">
                                  {availableObjectives.map((tp) => {
                                    const parentCp = relevantCps.find(
                                      (c) => c.id === tp.competencyId
                                    );
                                    const isChecked = row.selectedTpIds.includes(tp.id);
                                    return (
                                      <label
                                        key={tp.id}
                                        className="flex items-start gap-2 text-xs text-slate-800 cursor-pointer"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={isChecked}
                                          onChange={() => toggleStudentTp(st, tp.id)}
                                          className="mt-0.5 rounded border-slate-300 text-blue-800"
                                        />
                                        <span>
                                          <span className="font-mono font-semibold text-slate-600 mr-1">
                                            {tp.code}
                                          </span>
                                          {parentCp?.element && (
                                            <span className="font-semibold text-blue-800 mr-1">
                                              [{parentCp.element}]
                                            </span>
                                          )}
                                          {tp.description}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
                            Deskripsi Capaian Kompetensi
                          </label>
                          <textarea
                            rows={2}
                            disabled={!canEditSelected}
                            value={row.competencyAchieved}
                            onChange={(e) =>
                              updateTextField(st.id, 'competencyAchieved', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md disabled:bg-slate-50 disabled:text-slate-600 focus:outline-none focus:border-blue-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
                            Catatan Peningkatan / Bimbingan
                          </label>
                          <textarea
                            rows={2}
                            disabled={!canEditSelected}
                            value={row.competencyNeedsHelp}
                            onChange={(e) =>
                              updateTextField(st.id, 'competencyNeedsHelp', e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md disabled:bg-slate-50 disabled:text-slate-600 focus:outline-none focus:border-blue-800"
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
