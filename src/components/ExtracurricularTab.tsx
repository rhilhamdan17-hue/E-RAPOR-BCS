import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, Pencil, Plus, Save, Search, Trash2, X } from 'lucide-react';
import {
  CurrentMember,
  Extracurricular,
  ExtracurricularActivity,
  SchoolClass,
  SchoolMember,
  Student,
} from '../types/rapor';

interface ExtracurricularTabProps {
  currentMember: CurrentMember;
  members: SchoolMember[];
  classes: SchoolClass[];
  students: Student[];
  activities: ExtracurricularActivity[];
  extracurriculars: Extracurricular[];
  onCreateActivity: (payload: {
    name: string;
    coachMemberId: number | null;
    description: string;
    sortOrder: number;
  }) => Promise<void>;
  onUpdateActivity: (
    activityId: number,
    payload: {
      name?: string;
      coachMemberId?: number | null;
      description?: string;
      sortOrder?: number;
    }
  ) => Promise<void>;
  onDeleteActivity: (activityId: number) => Promise<void>;
  onSaveActivityEntries: (
    activityId: number,
    participants: Array<{ studentId: number; predicate: string; description: string }>
  ) => Promise<void>;
}

interface ParticipantDraft {
  active: boolean;
  predicate: string;
  description: string;
}

export const ExtracurricularTab: React.FC<ExtracurricularTabProps> = ({
  currentMember,
  members,
  classes,
  students,
  activities,
  extracurriculars,
  onCreateActivity,
  onUpdateActivity,
  onDeleteActivity,
  onSaveActivityEntries,
}) => {
  const [selectedActivityId, setSelectedActivityId] = useState<number>(activities[0]?.id ?? 0);
  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<number, ParticipantDraft>>({});
  const [savingEntries, setSavingEntries] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Admin modal for adding/editing master extracurricular activity
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ExtracurricularActivity | null>(null);
  const [actName, setActName] = useState('');
  const [actCoachId, setActCoachId] = useState<string>('');
  const [actDescription, setActDescription] = useState('');
  const [savingActivity, setSavingActivity] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingActivityId, setDeletingActivityId] = useState<number | null>(null);

  useEffect(() => {
    if (activities.length > 0 && !activities.some((a) => a.id === selectedActivityId)) {
      const preferred =
        activities.find((a) => currentMember.coachedActivityIds.includes(a.id)) ?? activities[0];
      setSelectedActivityId(preferred.id);
    }
  }, [activities, selectedActivityId, currentMember.coachedActivityIds]);

  const activeActivity = useMemo(
    () => activities.find((a) => a.id === selectedActivityId) ?? null,
    [activities, selectedActivityId]
  );

  // Initialize participant drafts across ALL students for the active activity
  useEffect(() => {
    if (!activeActivity) {
      setDrafts({});
      return;
    }
    const nextDrafts: Record<number, ParticipantDraft> = {};
    const activityNameLower = activeActivity.name.trim().toLowerCase();

    for (const st of students) {
      const matched = extracurriculars.find(
        (e) =>
          e.studentId === st.id &&
          (e.activityId === activeActivity.id ||
            e.activityName.trim().toLowerCase() === activityNameLower)
      );
      if (matched) {
        nextDrafts[st.id] = {
          active: true,
          predicate: matched.predicate || 'Baik',
          description:
            matched.description ||
            `Aktif dan berpartisipasi baik dalam kegiatan ${activeActivity.name}.`,
        };
      } else {
        nextDrafts[st.id] = {
          active: false,
          predicate: 'Baik',
          description: `Aktif mengikuti kegiatan latihan dan program ${activeActivity.name}.`,
        };
      }
    }
    setDrafts(nextDrafts);
    setFeedback(null);
  }, [activeActivity?.id, activeActivity?.name, students, extracurriculars]);

  const canManageEntries = Boolean(
    activeActivity &&
      (currentMember.isAdmin ||
        activeActivity.coachMemberId === currentMember.id ||
        currentMember.coachedActivityIds.includes(activeActivity.id))
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((st) => {
      if (selectedClassId !== 'all' && st.classId !== selectedClassId) return false;
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.nisn.toLowerCase().includes(q) ||
        st.className.toLowerCase().includes(q)
      );
    });
  }, [students, selectedClassId, searchQuery]);

  const totalActiveParticipants = useMemo(
    () => Object.values(drafts).filter((d) => d.active).length,
    [drafts]
  );

  const toggleParticipant = (studentId: number) => {
    if (!canManageEntries) return;
    setDrafts((prev) => {
      const curr = prev[studentId] ?? {
        active: false,
        predicate: 'Baik',
        description: activeActivity
          ? `Aktif mengikuti kegiatan latihan dan program ${activeActivity.name}.`
          : '',
      };
      return {
        ...prev,
        [studentId]: { ...curr, active: !curr.active },
      };
    });
  };

  const updateParticipantField = (
    studentId: number,
    patch: Partial<Pick<ParticipantDraft, 'predicate' | 'description'>>
  ) => {
    if (!canManageEntries) return;
    setDrafts((prev) => {
      const curr = prev[studentId] ?? {
        active: true,
        predicate: 'Baik',
        description: '',
      };
      return {
        ...prev,
        [studentId]: { ...curr, ...patch },
      };
    });
  };

  const handleSaveEntries = async () => {
    if (!activeActivity || !canManageEntries) return;
    setSavingEntries(true);
    setFeedback(null);
    try {
      const participants: Array<{ studentId: number; predicate: string; description: string }> = [];
      for (const st of students) {
        const d = drafts[st.id];
        if (d?.active) {
          participants.push({
            studentId: st.id,
            predicate: d.predicate || 'Baik',
            description:
              d.description.trim() || `Aktif mengikuti kegiatan ${activeActivity.name}.`,
          });
        }
      }
      await onSaveActivityEntries(activeActivity.id, participants);
      setFeedback({
        type: 'ok',
        text: `Data ${participants.length} peserta ekstrakurikuler ${activeActivity.name} berhasil disimpan ke rapor murid.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error ? err.message : 'Gagal menyimpan penilaian ekstrakurikuler.',
      });
    } finally {
      setSavingEntries(false);
    }
  };

  const openNewActivityModal = () => {
    setEditingActivity(null);
    setActName('');
    setActCoachId('');
    setActDescription('');
    setShowActivityModal(true);
  };

  const openEditActivityModal = (act: ExtracurricularActivity) => {
    setEditingActivity(act);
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
          name: actName.trim(),
          coachMemberId,
          description: actDescription.trim(),
        });
      } else {
        await onCreateActivity({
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
        text: err instanceof Error ? err.message : 'Gagal menyimpan data ekstrakurikuler.',
      });
    } finally {
      setSavingActivity(false);
    }
  };

  const coachMember = activeActivity?.coachMemberId
    ? members.find((m) => m.id === activeActivity.coachMemberId)
    : undefined;

  if (activities.length === 0 && !currentMember.isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <p className="text-sm font-semibold text-slate-900">
          Belum Ada Penugasan Pembina Ekstrakurikuler
        </p>
        <p className="text-xs text-slate-500">
          Hubungi Admin Sekolah untuk menugaskan akun Anda sebagai Pembina pada kegiatan ekstrakurikuler tertentu.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Penilaian Ekstrakurikuler (Pembina Eskul)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pembina menilai peserta lintas tingkatan kelas (X, XI, XII) khusus pada bidang ekstrakurikuler yang diampu tanpa mengganggu data ekstrakurikuler lainnya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentMember.isAdmin && (
            <button
              type="button"
              onClick={openNewActivityModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Bidang Eskul
            </button>
          )}
          {activeActivity && canManageEntries && (
            <button
              type="button"
              onClick={handleSaveEntries}
              disabled={savingEntries}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {savingEntries ? 'Menyimpan...' : `Simpan Nilai (${totalActiveParticipants} Peserta)`}
            </button>
          )}
        </div>
      </div>

      {/* Selector Bidang Ekstrakurikuler */}
      {activities.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {activities.map((act) => {
                const selected = act.id === selectedActivityId;
                const count = extracurriculars.filter(
                  (e) =>
                    e.activityId === act.id ||
                    e.activityName.trim().toLowerCase() === act.name.trim().toLowerCase()
                ).length;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setSelectedActivityId(act.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-blue-800 text-white border-blue-800'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>{act.name}</span>
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        selected ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            {activeActivity && currentMember.isAdmin && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditActivityModal(activeActivity)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Atur Pembina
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

          {activeActivity && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
              <div>
                <span className="font-semibold text-slate-900">{activeActivity.name}</span>
                {activeActivity.description ? ` — ${activeActivity.description}` : ''}
              </div>
              <div>
                Pembina Eskul:{' '}
                <span className="font-semibold text-slate-900">
                  {coachMember ? coachMember.name : 'Belum ditugaskan'}
                </span>
              </div>
            </div>
          )}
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

      {/* Filter Kelas & Pencarian */}
      {activeActivity && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSelectedClassId('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  selectedClassId === 'all'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Kelas ({students.length})
              </button>
              {classes.map((cls) => {
                const count = students.filter((s) => s.classId === cls.id).length;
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

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 w-16 text-center">Ikut</th>
                  <th className="px-4 py-3">Peserta Didik</th>
                  <th className="px-3 py-3 w-24">Kelas</th>
                  <th className="px-3 py-3 w-44">Predikat</th>
                  <th className="px-4 py-3">Deskripsi / Keterangan di Rapor</th>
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
                    return (
                      <tr
                        key={st.id}
                        className={draft.active ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'}
                      >
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            disabled={!canManageEntries}
                            onClick={() => toggleParticipant(st.id)}
                            aria-label={`Ikutkan ${st.fullName}`}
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
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold text-slate-700">
                          {st.className}
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={draft.predicate}
                            disabled={!draft.active || !canManageEntries}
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
                            disabled={!draft.active || !canManageEntries}
                            onChange={(e) =>
                              updateParticipantField(st.id, { description: e.target.value })
                            }
                            placeholder={
                              draft.active
                                ? 'Deskripsi keaktifan & capaian murid...'
                                : 'Centang kolom Ikut untuk mengisi nilai'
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

      {/* Modal Tambah / Edit Bidang Ekstrakurikuler (Admin) */}
      {showActivityModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">
                {editingActivity ? 'Edit Ekstrakurikuler & Pembina' : 'Tambah Bidang Ekstrakurikuler'}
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
                  Nama Ekstrakurikuler
                </label>
                <input
                  type="text"
                  required
                  value={actName}
                  onChange={(e) => setActName(e.target.value)}
                  placeholder="Contoh: Futsal / Rohis / Tari Tradisional"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guru Pembina Ekstrakurikuler
                </label>
                <select
                  value={actCoachId}
                  onChange={(e) => setActCoachId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                >
                  <option value="">-- Belum Ditentukan --</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.email})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Guru yang sama tetap dapat merangkap sebagai Wali Kelas maupun Guru Mapel.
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
                  placeholder="Tujuan atau jadwal pembinaan kegiatan..."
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
                  {savingActivity ? 'Menyimpan...' : 'Simpan Bidang Eskul'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
