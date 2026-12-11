import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, UserPlus, X } from 'lucide-react';
import {
  CurrentMember,
  ExtracurricularActivity,
  SchoolClass,
  SchoolMajor,
  SchoolMember,
  Subject,
  TeachingAssignment,
  normalizeSafeImageUrl,
} from '../types/rapor';

interface TeachersTabProps {
  currentMember: CurrentMember;
  members: SchoolMember[];
  majors: SchoolMajor[];
  classes: SchoolClass[];
  subjects: Subject[];
  assignments: TeachingAssignment[];
  extracurricularActivities: ExtracurricularActivity[];
  onSaveMember: (payload: {
    id?: number;
    email: string;
    name: string;
    nip: string;
    signatureUrl?: string;
    isAdmin: boolean;
    homeroomClassIds: number[];
    coachedActivityIds: number[];
    assignments: Array<{ subjectId: number; classId: number }>;
  }) => Promise<void>;
  onDeleteMember: (memberId: number) => Promise<void>;
  onCreateClass: (payload: {
    name: string;
    majorId?: number | null;
    major?: string;
    phase: string;
    sortOrder: number;
  }) => Promise<void>;
}

export const TeachersTab: React.FC<TeachersTabProps> = ({
  currentMember,
  members,
  majors,
  classes,
  subjects,
  assignments,
  extracurricularActivities,
  onSaveMember,
  onDeleteMember,
  onCreateClass,
}) => {
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<number | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [nip, setNip] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');
  const [sigPreviewError, setSigPreviewError] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [homeroomClassIds, setHomeroomClassIds] = useState<number[]>([]);
  const [coachedActivityIds, setCoachedActivityIds] = useState<number[]>([]);
  const [selectedPairs, setSelectedPairs] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [newClassName, setNewClassName] = useState('');
  const [newClassMajorId, setNewClassMajorId] = useState('');
  const [newClassPhase, setNewClassPhase] = useState('Fase E');
  const [addingClass, setAddingClass] = useState(false);

  const safeSignaturePreviewUrl = normalizeSafeImageUrl(signatureUrl);
  useEffect(() => {
    setSigPreviewError(false);
  }, [safeSignaturePreviewUrl]);

  const openNewModal = () => {
    setEditingMemberId(undefined);
    setEmail('');
    setName('');
    setNip('');
    setSignatureUrl('');
    setIsAdmin(false);
    setHomeroomClassIds([]);
    setCoachedActivityIds([]);
    setSelectedPairs(new Set());
    setErrorMsg(null);
    setShowMemberModal(true);
  };

  const openEditModal = (m: SchoolMember) => {
    setEditingMemberId(m.id);
    setEmail(m.email);
    setName(m.name);
    setNip(m.nip);
    setSignatureUrl(m.signatureUrl ?? '');
    setIsAdmin(m.isAdmin);
    setHomeroomClassIds(
      classes.filter((c) => c.homeroomMemberId === m.id).map((c) => c.id)
    );
    setCoachedActivityIds(
      extracurricularActivities
        .filter((a) => a.coachMemberId === m.id)
        .map((a) => a.id)
    );
    const pairSet = new Set<string>();
    assignments
      .filter((a) => a.memberId === m.id)
      .forEach((a) => pairSet.add(`${a.subjectId}-${a.classId}`));
    setSelectedPairs(pairSet);
    setErrorMsg(null);
    setShowMemberModal(true);
  };

  const toggleHomeroomClass = (classId: number) => {
    setHomeroomClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const toggleCoachedActivity = (activityId: number) => {
    setCoachedActivityIds((prev) =>
      prev.includes(activityId)
        ? prev.filter((id) => id !== activityId)
        : [...prev, activityId]
    );
  };

  const toggleAssignment = (subjectId: number, classId: number) => {
    const key = `${subjectId}-${classId}`;
    setSelectedPairs((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleAllClassesForSubject = (subjectId: number) => {
    const allKeys = classes.map((c) => `${subjectId}-${c.id}`);
    const allSelected = allKeys.every((k) => selectedPairs.has(k));
    setSelectedPairs((prev) => {
      const next = new Set(prev);
      allKeys.forEach((k) => {
        if (allSelected) next.delete(k);
        else next.add(k);
      });
      return next;
    });
  };

  const handleSubmitMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const pairList = Array.from(selectedPairs).map((k) => {
        const [subjectId, classId] = k.split('-').map(Number);
        return { subjectId, classId };
      });
      await onSaveMember({
        id: editingMemberId,
        email,
        name,
        nip,
        signatureUrl,
        isAdmin,
        homeroomClassIds,
        coachedActivityIds,
        assignments: pairList,
      });
      setShowMemberModal(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan akun guru.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    setAddingClass(true);
    try {
      const majorIdNum = newClassMajorId ? Number(newClassMajorId) : null;
      const majorObj = majorIdNum ? majors.find((m) => m.id === majorIdNum) : undefined;
      await onCreateClass({
        name: newClassName.trim(),
        majorId: majorIdNum,
        major: majorObj?.name ?? '',
        phase: newClassPhase,
        sortOrder: classes.length + 1,
      });
      setNewClassName('');
      setNewClassMajorId('');
    } finally {
      setAddingClass(false);
    }
  };

  const summarizeMemberSubjects = (memberId: number) => {
    const memberAssigns = assignments.filter((a) => a.memberId === memberId);
    const bySubj = new Map<number, string[]>();
    memberAssigns.forEach((a) => {
      const cls = classes.find((c) => c.id === a.classId);
      if (!cls) return;
      if (!bySubj.has(a.subjectId)) bySubj.set(a.subjectId, []);
      bySubj.get(a.subjectId)!.push(cls.name);
    });
    const list: string[] = [];
    bySubj.forEach((clsNames, subjId) => {
      const subj = subjects.find((s) => s.id === subjId);
      if (subj) {
        list.push(`${subj.code} (${clsNames.join(', ')})`);
      }
    });
    return list;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Akun Guru &amp; Penugasan Mengajar
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Satu akun Google guru dapat merangkap sekaligus sebagai Wali Kelas, Guru Mapel (1 atau semua 3 tingkatan), dan Pembina Ekstrakurikuler.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Tambah Akun Guru
        </button>
      </div>

      {/* Daftar Guru & Tugas */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Nama Guru &amp; Email Google</th>
                <th className="px-3 py-3">Peran, Wali &amp; Pembina Eskul</th>
                <th className="px-4 py-3">Mata Pelajaran Diampu (Lintas Tingkatan)</th>
                <th className="px-3 py-3">Status Login</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => {
                const homerooms = classes.filter((c) => c.homeroomMemberId === m.id);
                const coached = extracurricularActivities.filter(
                  (a) => a.coachMemberId === m.id
                );
                const subjSummary = summarizeMemberSubjects(m.id);
                const roleParts: string[] = [];
                if (m.isAdmin) roleParts.push('Admin Sekolah');
                if (homerooms.length > 0) {
                  roleParts.push(`Wali Kelas ${homerooms.map((c) => c.name).join(', ')}`);
                }
                if (subjSummary.length > 0) {
                  roleParts.push('Guru Mapel');
                }
                if (coached.length > 0) {
                  roleParts.push(`Pembina Eskul (${coached.map((a) => a.name).join(', ')})`);
                }
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-950">{m.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{m.email}</div>
                      {m.nip && (
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          NUPTK. {m.nip}
                        </div>
                      )}
                      {m.signatureUrl && (
                        <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
                          TTD Digital Google Drive terpasang
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-800 max-w-xs leading-relaxed">
                      {roleParts.length > 0 ? roleParts.join(' · ') : 'Belum ada tugas'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 leading-relaxed max-w-md">
                      {subjSummary.length > 0 ? (
                        subjSummary.join(' · ')
                      ) : (
                        <span className="text-slate-400">Tidak mengampu mapel</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <span className={m.userId ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                        {m.userId ? 'Sudah Pernah Masuk' : 'Menunggu Login Google'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          aria-label={`Edit ${m.name}`}
                          className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-md"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {m.id !== currentMember.id && (
                          confirmDeleteId === m.id ? (
                            <button
                              type="button"
                              disabled={deletingId === m.id}
                              onClick={async () => {
                                setDeletingId(m.id);
                                try {
                                  await onDeleteMember(m.id);
                                  setConfirmDeleteId(null);
                                } finally {
                                  setDeletingId(null);
                                }
                              }}
                              className="px-2 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-60"
                            >
                              {deletingId === m.id ? 'Menghapus...' : 'Hapus?'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(m.id)}
                              aria-label={`Hapus ${m.name}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daftar Kelas & Tambah Kelas Baru */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-950">Daftar Rombel / Tingkatan Kelas</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Saat ini tersedia {classes.length} kelas ({classes.map((c) => c.name).join(', ')}).
            </p>
          </div>
          <form onSubmit={handleAddClass} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="Nama kelas (misal: X TKJ 1)"
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 w-40"
            />
            <select
              value={newClassMajorId}
              onChange={(e) => setNewClassMajorId(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800 max-w-[220px]"
            >
              <option value="">
                {majors.length > 0 ? '-- Konsentrasi Keahlian --' : 'Belum ada konsentrasi'}
              </option>
              {majors.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.code ? `${m.code} — ` : ''}
                  {m.name}
                </option>
              ))}
            </select>
            <select
              value={newClassPhase}
              onChange={(e) => setNewClassPhase(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            >
              <option value="Fase E">Fase E</option>
              <option value="Fase F">Fase F</option>
            </select>
            <button
              type="submit"
              disabled={addingClass || !newClassName.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Kelas
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {classes.map((cls) => {
            const wali = members.find((m) => m.id === cls.homeroomMemberId);
            return (
              <div
                key={cls.id}
                className="border border-slate-200 rounded-lg p-3.5 flex items-center justify-between"
              >
                <div>
                  <div className="font-semibold text-sm text-slate-950">
                    Kelas {cls.name} · {cls.phase}
                  </div>
                  {cls.major && (
                    <div className="text-xs font-medium text-blue-800 mt-0.5">
                      Jurusan: {cls.major}
                    </div>
                  )}
                  <div className="text-xs text-slate-500 mt-0.5">
                    Wali Kelas: {wali ? wali.name : 'Belum ditentukan'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Tambah / Edit Guru & Matriks Penugasan */}
      {showMemberModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">
                {editingMemberId ? 'Edit Guru & Penugasan' : 'Tambah Akun Guru Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setShowMemberModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitMember} className="p-6 space-y-6">
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Google Guru (untuk Login)
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama.guru@gmail.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap &amp; Gelar
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Budi Santoso, S.Pd."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NUPTK (Opsional)
                  </label>
                  <input
                    type="text"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAdmin}
                      onChange={(e) => setIsAdmin(e.target.checked)}
                      className="rounded border-slate-300 text-blue-800"
                    />
                    Jadikan Admin / Operator Sekolah
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Link Tanda Tangan Google Drive (untuk Wali Kelas, Opsional)
                  </label>
                  <input
                    type="url"
                    value={signatureUrl}
                    onChange={(e) => setSignatureUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                  {signatureUrl.trim() && (
                    safeSignaturePreviewUrl ? (
                      sigPreviewError ? (
                        <p className="text-[11px] text-amber-700 mt-1.5">
                          Gambar belum dapat dimuat. Pastikan file Drive disetel ke &ldquo;Siapa saja yang memiliki link&rdquo;.
                        </p>
                      ) : (
                        <div className="mt-2 p-2 rounded-lg border border-slate-200 bg-slate-50 inline-flex items-center gap-3">
                          <img
                            src={safeSignaturePreviewUrl}
                            alt="Pratinjau TTD"
                            onError={() => setSigPreviewError(true)}
                            referrerPolicy="no-referrer"
                            className="h-12 max-w-[140px] object-contain bg-white rounded border border-slate-200 p-1"
                          />
                          <span className="text-[11px] font-medium text-emerald-700">Pratinjau TTD siap cetak</span>
                        </div>
                      )
                    ) : (
                      <p className="text-[11px] text-red-700 mt-1.5">
                        Link harus berupa tautan URL lengkap (https://...).
                      </p>
                    )
                  )}
                </div>
              </div>

              {/* Tugas Wali Kelas */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <div className="text-xs font-bold text-slate-900">
                  1. Tugas Wali Kelas (boleh kosong atau pilih lebih dari satu)
                </div>
                <div className="flex flex-wrap gap-3">
                  {classes.map((cls) => {
                    const checked = homeroomClassIds.includes(cls.id);
                    const otherWali =
                      cls.homeroomMemberId && cls.homeroomMemberId !== editingMemberId
                        ? members.find((m) => m.id === cls.homeroomMemberId)?.name
                        : null;
                    return (
                      <label
                        key={cls.id}
                        className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium border rounded-lg cursor-pointer ${
                          checked
                            ? 'bg-blue-50 border-blue-300 text-blue-900'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleHomeroomClass(cls.id)}
                          className="rounded border-slate-300 text-blue-800"
                        />
                        <span>
                          Kelas {cls.name}
                          {otherWali ? ` (saat ini: ${otherWali})` : ''}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Matriks Guru Mapel x 3 Tingkatan */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <div className="text-xs font-bold text-slate-900">
                  2. Tugas Guru Mata Pelajaran (Centang tingkatan kelas yang diajar)
                </div>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                        <th className="px-3 py-2.5">Mata Pelajaran</th>
                        {classes.map((cls) => (
                          <th key={cls.id} className="px-3 py-2.5 text-center w-20">
                            {cls.name}
                          </th>
                        ))}
                        <th className="px-3 py-2.5 text-right w-28">Pintasan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {subjects.map((sub) => {
                        const allSelected =
                          classes.length > 0 &&
                          classes.every((c) => selectedPairs.has(`${sub.id}-${c.id}`));
                        return (
                          <tr key={sub.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-medium text-slate-900">
                              <span className="font-mono text-slate-500 mr-1.5">{sub.code}</span>
                              {sub.name}
                            </td>
                            {classes.map((cls) => {
                              const checked = selectedPairs.has(`${sub.id}-${cls.id}`);
                              return (
                                <td key={cls.id} className="px-3 py-2 text-center">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleAssignment(sub.id, cls.id)}
                                    aria-label={`${sub.name} kelas ${cls.name}`}
                                    className="rounded border-slate-300 text-blue-800 cursor-pointer"
                                  />
                                </td>
                              );
                            })}
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => toggleAllClassesForSubject(sub.id)}
                                className="text-[11px] font-semibold text-blue-800 hover:underline whitespace-nowrap"
                              >
                                {allSelected ? 'Kosongkan' : 'Semua Kelas'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tugas Pembina Ekstrakurikuler */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <div className="text-xs font-bold text-slate-900">
                  3. Tugas Pembina Ekstrakurikuler (boleh kosong atau pilih lebih dari satu)
                </div>
                {extracurricularActivities.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada bidang ekstrakurikuler terdaftar. Tambah bidang eskul pada menu Ekstrakurikuler.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {extracurricularActivities.map((act) => {
                      const checked = coachedActivityIds.includes(act.id);
                      const otherCoach =
                        act.coachMemberId && act.coachMemberId !== editingMemberId
                          ? members.find((m) => m.id === act.coachMemberId)?.name
                          : null;
                      return (
                        <label
                          key={act.id}
                          className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium border rounded-lg cursor-pointer ${
                            checked
                              ? 'bg-blue-50 border-blue-300 text-blue-900'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCoachedActivity(act.id)}
                            className="rounded border-slate-300 text-blue-800"
                          />
                          <span>
                            {act.name}
                            {otherCoach ? ` (pembina saat ini: ${otherCoach})` : ''}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowMemberModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Guru & Penugasan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
