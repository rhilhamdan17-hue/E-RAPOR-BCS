import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Award, Save } from 'lucide-react';
import {
  CurrentMember,
  Extracurricular,
  ExtracurricularActivity,
  SchoolClass,
  SchoolMember,
  Student,
} from '../types/rapor';

interface AttendanceExtraTabProps {
  currentMember: CurrentMember;
  classes: SchoolClass[];
  students: Student[];
  extracurriculars: Extracurricular[];
  extracurricularActivities: ExtracurricularActivity[];
  members: SchoolMember[];
  onSaveStudentMeta: (studentId: number, data: Partial<Student>) => Promise<void>;
  onOpenExtracurriculars?: () => void;
}

export const AttendanceExtraTab: React.FC<AttendanceExtraTabProps> = ({
  currentMember,
  classes,
  students,
  extracurriculars,
  extracurricularActivities,
  members,
  onSaveStudentMeta,
  onOpenExtracurriculars,
}) => {
  const homeroomClasses = useMemo(() => {
    if (currentMember.isAdmin) return classes;
    return classes.filter((c) => currentMember.homeroomClassIds.includes(c.id));
  }, [classes, currentMember]);

  const [selectedClassId, setSelectedClassId] = useState<number>(homeroomClasses[0]?.id ?? 0);

  useEffect(() => {
    if (homeroomClasses.length > 0 && !homeroomClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(homeroomClasses[0].id);
    }
  }, [homeroomClasses, selectedClassId]);

  const classStudents = useMemo(
    () => students.filter((s) => s.classId === selectedClassId),
    [students, selectedClassId]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<number>(classStudents[0]?.id ?? 0);
  const [sickDays, setSickDays] = useState(0);
  const [permitDays, setPermitDays] = useState(0);
  const [absentDays, setAbsentDays] = useState(0);
  const [homeroomNote, setHomeroomNote] = useState('');
  const [promotionStatus, setPromotionStatus] = useState('Naik ke Kelas Berikutnya');
  const [isPublished, setIsPublished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (classStudents.length > 0 && !classStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(classStudents[0].id);
    }
  }, [classStudents, selectedStudentId]);

  const activeStudent = classStudents.find((s) => s.id === selectedStudentId);

  useEffect(() => {
    if (!activeStudent) return;
    setSickDays(activeStudent.sickDays);
    setPermitDays(activeStudent.permitDays);
    setAbsentDays(activeStudent.absentDays);
    setHomeroomNote(activeStudent.homeroomNote);
    setPromotionStatus(activeStudent.promotionStatus);
    setIsPublished(activeStudent.isPublished);
    setFeedback(null);
  }, [activeStudent?.id, students]);

  const studentExtras = useMemo(() => {
    if (!activeStudent) return [];
    return extracurriculars.filter((e) => e.studentId === activeStudent.id);
  }, [activeStudent, extracurriculars]);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent) return;
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveStudentMeta(activeStudent.id, {
        sickDays,
        permitDays,
        absentDays,
        homeroomNote,
        promotionStatus,
        isPublished,
      });
      setFeedback({
        type: 'ok',
        text: `Data ketidakhadiran dan catatan wali kelas untuk ${activeStudent.fullName} berhasil disimpan.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan data.',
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

  return (
    <form onSubmit={handleSaveAll} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Absensi &amp; Catatan Wali Kelas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Isi ketidakhadiran, catatan perkembangan murid, keputusan kenaikan, dan publikasi rapor murid ke portal NISN.
          </p>
        </div>
        {activeStudent && (
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan Data Wali Kelas'}
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="att-class-select" className="block text-xs font-semibold text-slate-600 mb-1">
              Kelas Wali
            </label>
            <select
              id="att-class-select"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(Number(e.target.value))}
              className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 min-w-[140px]"
            >
              {homeroomClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  Kelas {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="student-extra-select" className="block text-xs font-semibold text-slate-600 mb-1">
              Pilih Peserta Didik
            </label>
            <select
              id="student-extra-select"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(Number(e.target.value))}
              className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 min-w-[260px]"
            >
              {classStudents.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} — NISN {st.nisn}
                </option>
              ))}
            </select>
          </div>
        </div>
        {activeStudent && (
          <div className="text-xs text-slate-600 pb-2">
            Orang Tua: <span className="font-medium text-slate-900">{activeStudent.parentName}</span>
          </div>
        )}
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

      {!activeStudent ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Belum ada peserta didik di kelas ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-950">Ketidakhadiran (Hari)</h2>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sakit</label>
                  <input
                    type="number"
                    min={0}
                    value={sickDays}
                    onChange={(e) => setSickDays(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Izin</label>
                  <input
                    type="number"
                    min={0}
                    value={permitDays}
                    onChange={(e) => setPermitDays(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Alpha</label>
                  <input
                    type="number"
                    min={0}
                    value={absentDays}
                    onChange={(e) => setAbsentDays(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-950">Catatan &amp; Keputusan</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Wali Kelas
                </label>
                <textarea
                  rows={4}
                  value={homeroomNote}
                  onChange={(e) => setHomeroomNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Keputusan Kenaikan / Kelulusan (Semester Genap)
                </label>
                <input
                  type="text"
                  value={promotionStatus}
                  onChange={(e) => setPromotionStatus(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>
              <div className="pt-3 border-t border-slate-200">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="rounded border-slate-300 text-blue-800"
                  />
                  Publikasikan ke Portal Murid (akses via NISN)
                </label>
              </div>
            </div>
          </div>

          {/* Read-only Ekstrakurikuler Summary (Filled by Pembina Eskul) */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-blue-800 shrink-0" />
                  <h2 className="text-base font-bold text-slate-950">
                    Rekap Ekstrakurikuler Murid
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Penilaian ekstrakurikuler diisi langsung oleh Guru Pembina Eskul pada menu Ekstrakurikuler dan otomatis tampil di rapor murid ini.
                </p>
              </div>
              {canAccessEskulMenu && onOpenExtracurriculars && (
                <button
                  type="button"
                  onClick={onOpenExtracurriculars}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap shrink-0"
                >
                  Isi Nilai Eskul
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {studentExtras.length === 0 ? (
              <div className="py-10 px-4 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                Belum ada nilai ekstrakurikuler dari Pembina Eskul untuk {activeStudent.fullName}.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {studentExtras.map((ext, idx) => {
                  const matchedAct = extracurricularActivities.find(
                    (a) =>
                      a.id === ext.activityId ||
                      a.name.trim().toLowerCase() === ext.activityName.trim().toLowerCase()
                  );
                  const coach = matchedAct?.coachMemberId
                    ? members.find((m) => m.id === matchedAct.coachMemberId)
                    : undefined;
                  return (
                    <div key={ext.id ?? idx} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-bold text-slate-900">
                          {ext.activityName}
                        </span>
                        <span className="text-xs font-semibold text-blue-800">
                          Predikat: {ext.predicate}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {ext.description}
                      </p>
                      {coach && (
                        <p className="text-[11px] text-slate-400">
                          Pembina: {coach.name}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </form>
  );
};
