import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  X,
} from 'lucide-react';
import {
  ClassPromotionRuleInput,
  PromoteStudentsRequest,
  PromoteStudentsResponse,
  SchoolClass,
  Student,
} from '../types/rapor';
import {
  detectClassPromotionSuggestion,
  isStudentMarkedStayInClass,
} from '../utils/classPromotion';

interface ClassPromotionModalProps {
  open: boolean;
  onClose: () => void;
  classes: SchoolClass[];
  students: Student[];
  academicYear: string;
  semester: string;
  onPromote: (payload: PromoteStudentsRequest) => Promise<PromoteStudentsResponse>;
}

interface RowDraftState {
  sourceClassId: number;
  action: 'existing' | 'create' | 'keep' | 'graduate_alumni';
  targetClassId: number;
  targetClassName: string;
  targetPhase: string;
  isFinalGrade: boolean;
}

export const ClassPromotionModal: React.FC<ClassPromotionModalProps> = ({
  open,
  onClose,
  classes,
  students,
  academicYear,
  semester,
  onPromote,
}) => {
  const [rows, setRows] = useState<RowDraftState[]>([]);
  const [excludedStudentIds, setExcludedStudentIds] = useState<Set<number>>(new Set());
  const [expandedClassId, setExpandedClassId] = useState<number | null>(null);
  const [archiveBeforePromote, setArchiveBeforePromote] = useState(true);
  const [resetGradesAndAttendance, setResetGradesAndAttendance] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    const initialRows: RowDraftState[] = classes.map((cls) => {
      const suggestion = detectClassPromotionSuggestion(cls, classes);
      if (suggestion.isFinalGrade) {
        return {
          sourceClassId: cls.id,
          action: 'keep',
          targetClassId: 0,
          targetClassName: '',
          targetPhase: cls.phase || 'Fase F',
          isFinalGrade: true,
        };
      }
      if (suggestion.matchedTargetClass) {
        return {
          sourceClassId: cls.id,
          action: 'existing',
          targetClassId: suggestion.matchedTargetClass.id,
          targetClassName: suggestion.matchedTargetClass.name,
          targetPhase: suggestion.matchedTargetClass.phase || suggestion.suggestedPhase,
          isFinalGrade: false,
        };
      }
      if (suggestion.suggestedNextName) {
        return {
          sourceClassId: cls.id,
          action: 'create',
          targetClassId: 0,
          targetClassName: suggestion.suggestedNextName,
          targetPhase: suggestion.suggestedPhase,
          isFinalGrade: false,
        };
      }
      return {
        sourceClassId: cls.id,
        action: 'keep',
        targetClassId: 0,
        targetClassName: '',
        targetPhase: cls.phase || 'Fase F',
        isFinalGrade: false,
      };
    });

    const autoStayIds = new Set<number>();
    for (const st of students) {
      if (isStudentMarkedStayInClass(st.promotionStatus)) {
        autoStayIds.add(st.id);
      }
    }

    setRows(initialRows);
    setExcludedStudentIds(autoStayIds);
    setExpandedClassId(null);
    setArchiveBeforePromote(true);
    setResetGradesAndAttendance(false);
    setConfirmed(false);
    setErrorMsg(null);
  }, [open, classes, students]);

  const studentsByClassId = useMemo(() => {
    const map = new Map<number, Student[]>();
    for (const st of students) {
      if (!st.classId) continue;
      const list = map.get(st.classId) ?? [];
      list.push(st);
      map.set(st.classId, list);
    }
    return map;
  }, [students]);

  const collisionClassNames = useMemo(() => {
    const incomingTargets = new Set<number>();
    for (const row of rows) {
      if (row.action === 'existing' && row.targetClassId > 0) {
        const sourceStudents = studentsByClassId.get(row.sourceClassId) ?? [];
        const moving = sourceStudents.some((s) => !excludedStudentIds.has(s.id));
        if (moving) incomingTargets.add(row.targetClassId);
      }
    }
    const warnings: string[] = [];
    for (const row of rows) {
      if (row.action === 'keep' && incomingTargets.has(row.sourceClassId)) {
        const count = (studentsByClassId.get(row.sourceClassId) ?? []).length;
        if (count > 0) {
          const cls = classes.find((c) => c.id === row.sourceClassId);
          if (cls) {
            warnings.push(
              `Kelas ${cls.name} masih memiliki ${count} murid dan tetap berada di kelas tersebut sementara ada kelas di bawahnya yang akan naik ke ${cls.name}.`
            );
          }
        }
      }
    }
    return warnings;
  }, [rows, studentsByClassId, excludedStudentIds, classes]);

  const summary = useMemo(() => {
    let promoteTotal = 0;
    let stayTotal = 0;
    let graduateTotal = 0;
    const newClassNames = new Set<string>();

    for (const row of rows) {
      const clsStudents = studentsByClassId.get(row.sourceClassId) ?? [];
      if (row.action === 'keep') continue;
      if (row.action === 'create' && row.targetClassName.trim()) {
        newClassNames.add(row.targetClassName.trim());
      }
      for (const st of clsStudents) {
        if (excludedStudentIds.has(st.id)) {
          stayTotal += 1;
        } else if (row.action === 'graduate_alumni') {
          graduateTotal += 1;
        } else {
          promoteTotal += 1;
        }
      }
    }

    return {
      promoteTotal,
      stayTotal,
      graduateTotal,
      newClassesCount: newClassNames.size,
      hasAction: promoteTotal > 0 || graduateTotal > 0 || newClassNames.size > 0,
    };
  }, [rows, studentsByClassId, excludedStudentIds]);

  if (!open) return null;

  const updateRow = (sourceClassId: number, patch: Partial<RowDraftState>) => {
    setRows((prev) =>
      prev.map((r) => (r.sourceClassId === sourceClassId ? { ...r, ...patch } : r))
    );
  };

  const toggleStudentStay = (studentId: number) => {
    setExcludedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.hasAction || !confirmed) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const rules: ClassPromotionRuleInput[] = rows.map((r) => ({
        sourceClassId: r.sourceClassId,
        action: r.action,
        targetClassId: r.action === 'existing' ? r.targetClassId : undefined,
        targetClassName: r.action === 'create' ? r.targetClassName.trim() : undefined,
        targetPhase: r.action === 'create' ? r.targetPhase : undefined,
      }));

      await onPromote({
        rules,
        excludedStudentIds: Array.from(excludedStudentIds),
        archiveBeforePromote,
        archiveLabel: `Arsip Sebelum Kenaikan Kelas (${academicYear} ${semester})`,
        resetGradesAndAttendance,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses kenaikan kelas otomatis.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-800 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                Kenaikan Kelas Otomatis (X → XI → XII)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Pindahkan murid ke tingkat kelas berikutnya secara massal dan aman tanpa memindahkan murid satu per satu.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="p-6 space-y-5 overflow-y-auto flex-1">
            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 font-medium">
                {errorMsg}
              </div>
            )}

            {collisionClassNames.length > 0 && (
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-2">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                  Perhatian: Kelas Tujuan Masih Berisi Murid Lama
                </div>
                {collisionClassNames.map((msg, idx) => (
                  <p key={idx}>{msg}</p>
                ))}
                <p className="text-amber-800">
                  Tip: Untuk kelas akhir (mis. XII) yang sudah lulus, ubah tujuannya ke{' '}
                  <strong>Lulus — Pindahkan ke Data Alumni</strong> agar otomatis masuk ke menu{' '}
                  <strong>Data Alumni</strong> dan tidak bercampur dengan murid XI yang naik ke XII.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.isFinalGrade
                            ? { ...r, action: 'graduate_alumni', targetClassId: 0 }
                            : r
                        )
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-md"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    Pindahkan Semua Kelas Akhir ke Data Alumni
                  </button>
                </div>
              </div>
            )}

            {classes.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg">
                Belum ada data kelas. Tambahkan daftar kelas terlebih dahulu di menu Data Kelas.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-3">Kelas Asal</th>
                      <th className="px-3 py-3 text-center w-10"></th>
                      <th className="px-4 py-3">Tujuan Kenaikan Kelas</th>
                      <th className="px-4 py-3 text-right">Murid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => {
                      const srcClass = classes.find((c) => c.id === row.sourceClassId);
                      if (!srcClass) return null;
                      const clsStudents = studentsByClassId.get(srcClass.id) ?? [];
                      const stayingCount = clsStudents.filter((s) =>
                        excludedStudentIds.has(s.id)
                      ).length;
                      const movingCount = clsStudents.length - stayingCount;
                      const isExpanded = expandedClassId === srcClass.id;

                      const selectValue =
                        row.action === 'existing'
                          ? `existing:${row.targetClassId}`
                          : row.action === 'create'
                            ? 'create'
                            : row.action === 'graduate_alumni'
                              ? 'graduate_alumni'
                              : 'keep';

                      return (
                        <React.Fragment key={srcClass.id}>
                          <tr className="hover:bg-slate-50/70 align-top">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-950">
                                {srcClass.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {srcClass.phase}
                                {srcClass.major ? ` · ${srcClass.major}` : ''}
                              </div>
                            </td>
                            <td className="px-2 py-3.5 text-center text-slate-400">
                              <ArrowRight className="w-4 h-4 mx-auto" />
                            </td>
                            <td className="px-4 py-3 space-y-2">
                              <select
                                value={selectValue}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === 'keep') {
                                    updateRow(srcClass.id, { action: 'keep', targetClassId: 0 });
                                  } else if (val === 'graduate_alumni') {
                                    updateRow(srcClass.id, {
                                      action: 'graduate_alumni',
                                      targetClassId: 0,
                                    });
                                  } else if (val === 'create') {
                                    const suggestion = detectClassPromotionSuggestion(
                                      srcClass,
                                      classes
                                    );
                                    updateRow(srcClass.id, {
                                      action: 'create',
                                      targetClassId: 0,
                                      targetClassName:
                                        row.targetClassName ||
                                        suggestion.suggestedNextName ||
                                        `${srcClass.name} Baru`,
                                      targetPhase:
                                        row.targetPhase || suggestion.suggestedPhase || 'Fase F',
                                    });
                                  } else if (val.startsWith('existing:')) {
                                    const tid = Number(val.replace('existing:', ''));
                                    const targetCls = classes.find((c) => c.id === tid);
                                    updateRow(srcClass.id, {
                                      action: 'existing',
                                      targetClassId: tid,
                                      targetClassName: targetCls?.name ?? '',
                                      targetPhase: targetCls?.phase ?? 'Fase F',
                                    });
                                  }
                                }}
                                className="w-full px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                              >
                                <option value="keep">
                                  Tetap di Kelas Ini (Tidak Dipindahkan)
                                </option>
                                <option value="create">
                                  + Buat Kelas Baru &amp; Naikkan ke Kelas Baru
                                </option>
                                {classes
                                  .filter((c) => c.id !== srcClass.id)
                                  .map((c) => (
                                    <option key={c.id} value={`existing:${c.id}`}>
                                      Naik ke Kelas {c.name} ({c.phase})
                                    </option>
                                  ))}
                                <option value="graduate_alumni">
                                  Lulus — Pindahkan ke Data Alumni
                                </option>
                              </select>

                              {row.action === 'create' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                  <input
                                    type="text"
                                    required
                                    value={row.targetClassName}
                                    onChange={(e) =>
                                      updateRow(srcClass.id, {
                                        targetClassName: e.target.value,
                                      })
                                    }
                                    placeholder="Nama kelas baru (mis. XI TKJ 1)"
                                    className="px-2.5 py-1.5 text-xs border border-blue-300 bg-blue-50/40 rounded-md focus:outline-none focus:border-blue-800"
                                  />
                                  <select
                                    value={row.targetPhase}
                                    onChange={(e) =>
                                      updateRow(srcClass.id, { targetPhase: e.target.value })
                                    }
                                    className="px-2.5 py-1.5 text-xs border border-blue-300 bg-blue-50/40 rounded-md focus:outline-none focus:border-blue-800"
                                  >
                                    <option value="Fase E">Fase E</option>
                                    <option value="Fase F">Fase F</option>
                                    <option value="Fase D">Fase D</option>
                                    <option value="Fase C">Fase C</option>
                                    <option value="Fase B">Fase B</option>
                                    <option value="Fase A">Fase A</option>
                                  </select>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="text-xs font-mono font-semibold text-slate-900">
                                {clsStudents.length} murid
                              </div>
                              {clsStudents.length > 0 && row.action !== 'keep' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedClassId(isExpanded ? null : srcClass.id)
                                  }
                                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-800 hover:underline"
                                >
                                  {stayingCount > 0
                                    ? `${movingCount} naik · ${stayingCount} tinggal`
                                    : 'Pilih pengecualian'}
                                  {isExpanded ? (
                                    <ChevronUp className="w-3 h-3" />
                                  ) : (
                                    <ChevronDown className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </td>
                          </tr>

                          {isExpanded && clsStudents.length > 0 && row.action !== 'keep' && (
                            <tr className="bg-slate-50">
                              <td colSpan={4} className="px-4 py-3">
                                <div className="text-[11px] font-semibold text-slate-700 mb-2">
                                  Centang murid yang{' '}
                                  {row.action === 'graduate_alumni' ? 'LULUS (MASUK ALUMNI)' : 'NAIK KELAS'} dari{' '}
                                  {srcClass.name} (hilangkan centang jika murid tinggal kelas / tidak naik):
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                                  {clsStudents.map((st) => {
                                    const isMoving = !excludedStudentIds.has(st.id);
                                    return (
                                      <label
                                        key={st.id}
                                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs cursor-pointer ${
                                          isMoving
                                            ? 'bg-white border-slate-200 text-slate-900'
                                            : 'bg-amber-50 border-amber-300 text-amber-950'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={isMoving}
                                          onChange={() => toggleStudentStay(st.id)}
                                          className="rounded border-slate-300 text-blue-800"
                                        />
                                        <span className="truncate flex-1">{st.fullName}</span>
                                        {!isMoving && (
                                          <span className="text-[10px] font-semibold text-amber-800 shrink-0">
                                            Tinggal
                                          </span>
                                        )}
                                      </label>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <div className="text-xs font-bold text-slate-900">
                Ringkasan Perubahan: {summary.promoteTotal} murid naik kelas
                {summary.stayTotal > 0 ? ` · ${summary.stayTotal} murid tinggal kelas` : ''}
                {summary.graduateTotal > 0 ? ` · ${summary.graduateTotal} murid lulus` : ''}
                {summary.newClassesCount > 0
                  ? ` · ${summary.newClassesCount} kelas tujuan baru akan dibuat otomatis`
                  : ''}
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={archiveBeforePromote}
                  onChange={(e) => setArchiveBeforePromote(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-800"
                />
                <span>
                  Simpan arsip backup otomatis ke server sebelum memindahkan kelas (sangat disarankan sebagai cadangan jika perlu dikembalikan).
                </span>
              </label>

              <label className="flex items-start gap-2 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resetGradesAndAttendance}
                  onChange={(e) => setResetGradesAndAttendance(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-800"
                />
                <span>
                  Kosongkan nilai rapor, absensi, catatan wali &amp; nilai eskul milik murid yang naik kelas agar siap diisi di tahun ajaran baru (biodata murid &amp; mata pelajaran tetap ada).
                </span>
              </label>

              <label className="flex items-start gap-2 text-xs font-semibold text-slate-900 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-800"
                />
                <span>
                  Saya sudah memeriksa pemetaan kelas asal &amp; tujuan di atas dan siap memproses kenaikan kelas sekarang.
                </span>
              </label>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0 bg-white rounded-b-xl">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!summary.hasAction || !confirmed || submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-lg transition-colors"
            >
              <GraduationCap className="w-4 h-4" />
              {submitting ? 'Memproses Kenaikan Kelas...' : 'Proses Kenaikan Kelas Sekarang'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
