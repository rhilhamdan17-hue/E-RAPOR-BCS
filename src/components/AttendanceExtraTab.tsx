import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Award, Check, CheckCheck, Save, Search, Sparkles } from 'lucide-react';
import {
  CurrentMember,
  Extracurricular,
  ExtracurricularActivity,
  SchoolClass,
  SchoolMember,
  Student,
} from '../types/rapor';

export interface HomeroomMetaBatchItem {
  studentId: number;
  sickDays: number;
  permitDays: number;
  absentDays: number;
  homeroomNote: string;
  promotionStatus: string;
  isPublished: boolean;
}

interface AttendanceExtraTabProps {
  currentMember: CurrentMember;
  classes: SchoolClass[];
  students: Student[];
  extracurriculars: Extracurricular[];
  extracurricularActivities: ExtracurricularActivity[];
  members: SchoolMember[];
  onSaveStudentMeta?: (studentId: number, data: Partial<Student>) => Promise<void>;
  onSaveStudentMetaBatch: (items: HomeroomMetaBatchItem[]) => Promise<void>;
  onOpenExtracurriculars?: () => void;
}

interface StudentMetaDraft {
  sickDays: number;
  permitDays: number;
  absentDays: number;
  homeroomNote: string;
  promotionStatus: string;
  isPublished: boolean;
}

const DEFAULT_NOTE_TEMPLATE =
  'Terus pertahankan semangat belajar, kedisiplinan, serta sikap sopan santun di lingkungan sekolah maupun rumah.';

const PROMOTION_OPTIONS = [
  'Naik ke Kelas XI',
  'Naik ke Kelas XII',
  'Naik ke Kelas Berikutnya',
  'Tinggal di Kelas',
  'Lulus',
  'Tidak Lulus',
] as const;

export const AttendanceExtraTab: React.FC<AttendanceExtraTabProps> = ({
  currentMember,
  classes,
  students,
  extracurriculars,
  onSaveStudentMetaBatch,
  onOpenExtracurriculars,
}) => {
  const homeroomClasses = useMemo(() => {
    if (currentMember.isAdmin) return classes;
    return classes.filter((c) => currentMember.homeroomClassIds.includes(c.id));
  }, [classes, currentMember]);

  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>(
    homeroomClasses.length === 1 ? homeroomClasses[0].id : 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<number, StudentMetaDraft>>({});
  const [bulkPromotion, setBulkPromotion] = useState('Naik ke Kelas Berikutnya');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const allowedStudents = useMemo(() => {
    if (currentMember.isAdmin) return students;
    const allowedSet = new Set(homeroomClasses.map((c) => c.id));
    return students.filter((s) => s.classId !== null && s.classId !== undefined && allowedSet.has(s.classId));
  }, [students, currentMember.isAdmin, homeroomClasses]);

  useEffect(() => {
    if (
      selectedClassId !== 'all' &&
      !homeroomClasses.some((c) => c.id === selectedClassId)
    ) {
      setSelectedClassId(homeroomClasses.length === 1 ? homeroomClasses[0].id : 'all');
    }
  }, [homeroomClasses, selectedClassId]);

  useEffect(() => {
    const next: Record<number, StudentMetaDraft> = {};
    for (const st of allowedStudents) {
      next[st.id] = {
        sickDays: st.sickDays ?? 0,
        permitDays: st.permitDays ?? 0,
        absentDays: st.absentDays ?? 0,
        homeroomNote: st.homeroomNote ?? '',
        promotionStatus: st.promotionStatus || 'Naik ke Kelas Berikutnya',
        isPublished: Boolean(st.isPublished),
      };
    }
    setDrafts(next);
  }, [allowedStudents]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allowedStudents.filter((st) => {
      if (selectedClassId !== 'all' && st.classId !== selectedClassId) return false;
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.nisn.toLowerCase().includes(q) ||
        st.className.toLowerCase().includes(q)
      );
    });
  }, [allowedStudents, selectedClassId, searchQuery]);

  const isRowDirty = (st: Student): boolean => {
    const d = drafts[st.id];
    if (!d) return false;
    return (
      d.sickDays !== (st.sickDays ?? 0) ||
      d.permitDays !== (st.permitDays ?? 0) ||
      d.absentDays !== (st.absentDays ?? 0) ||
      d.homeroomNote !== (st.homeroomNote ?? '') ||
      d.promotionStatus !== (st.promotionStatus || 'Naik ke Kelas Berikutnya') ||
      d.isPublished !== Boolean(st.isPublished)
    );
  };

  const dirtyStudents = useMemo(
    () => allowedStudents.filter((st) => isRowDirty(st)),
    [allowedStudents, drafts]
  );

  const updateDraft = (studentId: number, patch: Partial<StudentMetaDraft>) => {
    setDrafts((prev) => {
      const curr = prev[studentId] ?? {
        sickDays: 0,
        permitDays: 0,
        absentDays: 0,
        homeroomNote: '',
        promotionStatus: 'Naik ke Kelas Berikutnya',
        isPublished: false,
      };
      return {
        ...prev,
        [studentId]: { ...curr, ...patch },
      };
    });
  };

  const handleApplyBulkPublish = (publish: boolean) => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const st of filteredStudents) {
        if (next[st.id]) {
          next[st.id] = { ...next[st.id], isPublished: publish };
        }
      }
      return next;
    });
    setFeedback(null);
  };

  const handleApplyBulkPromotion = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const st of filteredStudents) {
        if (next[st.id]) {
          next[st.id] = { ...next[st.id], promotionStatus: bulkPromotion };
        }
      }
      return next;
    });
    setFeedback(null);
  };

  const handleFillEmptyNotes = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const st of filteredStudents) {
        const curr = next[st.id];
        if (curr && !curr.homeroomNote.trim()) {
          next[st.id] = { ...curr, homeroomNote: DEFAULT_NOTE_TEMPLATE };
        }
      }
      return next;
    });
    setFeedback(null);
  };

  const handleSaveAll = async () => {
    const targets = dirtyStudents.length > 0 ? dirtyStudents : filteredStudents;
    if (targets.length === 0) return;

    setSaving(true);
    setFeedback(null);
    try {
      const payload: HomeroomMetaBatchItem[] = targets.map((st) => {
        const d = drafts[st.id];
        return {
          studentId: st.id,
          sickDays: Math.max(0, Number(d?.sickDays ?? st.sickDays) || 0),
          permitDays: Math.max(0, Number(d?.permitDays ?? st.permitDays) || 0),
          absentDays: Math.max(0, Number(d?.absentDays ?? st.absentDays) || 0),
          homeroomNote: d?.homeroomNote ?? st.homeroomNote ?? '',
          promotionStatus: d?.promotionStatus ?? st.promotionStatus ?? 'Naik ke Kelas Berikutnya',
          isPublished: Boolean(d?.isPublished ?? st.isPublished),
        };
      });

      await onSaveStudentMetaBatch(payload);
      setFeedback({
        type: 'ok',
        text: `Data absensi, catatan wali kelas, dan status portal untuk ${payload.length} murid berhasil disimpan.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data wali kelas.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (homeroomClasses.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Menu ini hanya aktif bagi Wali Kelas atau Admin Sekolah.
      </div>
    );
  }

  const canAccessEskulMenu =
    currentMember.isAdmin || currentMember.coachedActivityIds.length > 0;

  const summaryStats = useMemo(() => {
    let totalS = 0;
    let totalI = 0;
    let totalA = 0;
    let published = 0;
    for (const st of filteredStudents) {
      const d = drafts[st.id];
      totalS += d?.sickDays ?? st.sickDays ?? 0;
      totalI += d?.permitDays ?? st.permitDays ?? 0;
      totalA += d?.absentDays ?? st.absentDays ?? 0;
      if (d?.isPublished ?? st.isPublished) published += 1;
    }
    return { totalS, totalI, totalA, published };
  }, [filteredStudents, drafts]);

  const allFilteredPublished =
    filteredStudents.length > 0 &&
    filteredStudents.every((st) => drafts[st.id]?.isPublished);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Absensi &amp; Catatan Wali Kelas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Isi ketidakhadiran (Sakit, Izin, Alpha), catatan wali kelas, keputusan kenaikan, dan publikasi portal NISN seluruh murid dalam satu tabel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canAccessEskulMenu && onOpenExtracurriculars && (
            <button
              type="button"
              onClick={onOpenExtracurriculars}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg whitespace-nowrap shrink-0"
            >
              <Award className="w-3.5 h-3.5 text-blue-800" />
              Isi Nilai Eskul
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving || filteredStudents.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving
              ? 'Menyimpan...'
              : dirtyStudents.length > 0
              ? `Simpan Perubahan (${dirtyStudents.length} Murid)`
              : `Simpan Semua (${filteredStudents.length} Murid)`}
          </button>
        </div>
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

      {/* Main Table Card (Matches ExtracurricularTab style) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Top Filter & Quick Helper Bar */}
        <div className="px-5 py-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {homeroomClasses.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelectedClassId('all')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    selectedClassId === 'all'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua Kelas ({allowedStudents.length})
                </button>
              )}
              {homeroomClasses.map((cls) => {
                const count = allowedStudents.filter((s) => s.classId === cls.id).length;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      selectedClassId === cls.id
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Kelas {cls.name} ({count})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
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

          {/* Bulk Helper Tools for Homeroom Teacher */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleFillEmptyNotes}
                disabled={filteredStudents.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                Isi Template Catatan Kosong
              </button>

              <button
                type="button"
                onClick={() => handleApplyBulkPublish(!allFilteredPublished)}
                disabled={filteredStudents.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                {allFilteredPublished ? 'Jadikan Draf Semua' : 'Publikasikan Semua ke Portal'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkPromotion}
                onChange={(e) => setBulkPromotion(e.target.value)}
                aria-label="Pilih template keputusan kenaikan kelas"
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
              >
                {PROMOTION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleApplyBulkPromotion}
                disabled={filteredStudents.length === 0}
                className="px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                Terapkan ke Tabel
              </button>
            </div>
          </div>
        </div>

        {/* Full-Class Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-3 py-3 w-12 text-center">No</th>
                <th className="px-4 py-3 min-w-[200px]">Peserta Didik</th>
                <th className="px-3 py-3 w-20">Kelas</th>
                <th className="px-2 py-3 w-20 text-center">Sakit</th>
                <th className="px-2 py-3 w-20 text-center">Izin</th>
                <th className="px-2 py-3 w-20 text-center">Alpha</th>
                <th className="px-3 py-3 min-w-[250px]">Catatan Wali Kelas</th>
                <th className="px-3 py-3 min-w-[180px]">Keputusan (Genap)</th>
                <th className="px-4 py-3 w-28 text-center">Portal NISN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                    Tidak ada peserta didik pada filter kelas atau pencarian ini.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st, idx) => {
                  const d = drafts[st.id] ?? {
                    sickDays: st.sickDays ?? 0,
                    permitDays: st.permitDays ?? 0,
                    absentDays: st.absentDays ?? 0,
                    homeroomNote: st.homeroomNote ?? '',
                    promotionStatus: st.promotionStatus || 'Naik ke Kelas Berikutnya',
                    isPublished: Boolean(st.isPublished),
                  };
                  const dirty = isRowDirty(st);
                  const stExtras = extracurriculars.filter((e) => e.studentId === st.id);

                  return (
                    <tr
                      key={st.id}
                      className={dirty ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'}
                    >
                      <td className="px-3 py-3 text-center text-xs font-mono tabular-nums text-slate-500 align-top pt-4">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900">{st.fullName}</div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500">
                          NISN {st.nisn}
                        </div>
                        {stExtras.length > 0 && (
                          <div className="text-[11px] text-blue-800 mt-1 truncate max-w-[220px]">
                            Eskul: {stExtras.map((e) => `${e.activityName} (${e.predicate})`).join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold text-slate-700 align-top pt-4">
                        {st.className}
                      </td>
                      <td className="px-2 py-2.5 align-top">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Sakit ${st.fullName}`}
                          value={d.sickDays}
                          onChange={(e) =>
                            updateDraft(st.id, {
                              sickDays: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 mx-auto block px-2 py-1.5 text-center text-xs font-mono tabular-nums border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                        />
                      </td>
                      <td className="px-2 py-2.5 align-top">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Izin ${st.fullName}`}
                          value={d.permitDays}
                          onChange={(e) =>
                            updateDraft(st.id, {
                              permitDays: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 mx-auto block px-2 py-1.5 text-center text-xs font-mono tabular-nums border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                        />
                      </td>
                      <td className="px-2 py-2.5 align-top">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Alpha ${st.fullName}`}
                          value={d.absentDays}
                          onChange={(e) =>
                            updateDraft(st.id, {
                              absentDays: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 mx-auto block px-2 py-1.5 text-center text-xs font-mono tabular-nums border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                        />
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <textarea
                          rows={2}
                          aria-label={`Catatan wali untuk ${st.fullName}`}
                          value={d.homeroomNote}
                          onChange={(e) =>
                            updateDraft(st.id, { homeroomNote: e.target.value })
                          }
                          placeholder="Tulis catatan perkembangan murid..."
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800 leading-relaxed"
                        />
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <select
                          aria-label={`Keputusan kenaikan ${st.fullName}`}
                          value={d.promotionStatus}
                          onChange={(e) =>
                            updateDraft(st.id, { promotionStatus: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                        >
                          {PROMOTION_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                          {!PROMOTION_OPTIONS.includes(
                            d.promotionStatus as (typeof PROMOTION_OPTIONS)[number]
                          ) &&
                            d.promotionStatus && (
                              <option value={d.promotionStatus}>{d.promotionStatus}</option>
                            )}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-center align-top">
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft(st.id, { isPublished: !d.isPublished })
                          }
                          aria-pressed={d.isPublished}
                          aria-label={`Publikasikan rapor ${st.fullName}`}
                          className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                            d.isPublished
                              ? 'bg-blue-800 border-blue-800 text-white'
                              : 'bg-white border-slate-300 text-slate-600 hover:border-blue-600'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>{d.isPublished ? 'Terbit' : 'Draf'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Summary & Save Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>
              Total Sakit: <strong className="text-slate-900">{summaryStats.totalS}</strong> hari
            </span>
            <span>
              Izin: <strong className="text-slate-900">{summaryStats.totalI}</strong> hari
            </span>
            <span>
              Alpha: <strong className="text-slate-900">{summaryStats.totalA}</strong> hari
            </span>
            <span>
              Terpublikasi:{' '}
              <strong className="text-blue-800">
                {summaryStats.published}/{filteredStudents.length}
              </strong>{' '}
              murid
            </span>
          </div>
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving || filteredStudents.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving
              ? 'Menyimpan...'
              : dirtyStudents.length > 0
              ? `Simpan Perubahan (${dirtyStudents.length} Murid)`
              : `Simpan Semua (${filteredStudents.length} Murid)`}
          </button>
        </div>
      </div>
    </div>
  );
};
