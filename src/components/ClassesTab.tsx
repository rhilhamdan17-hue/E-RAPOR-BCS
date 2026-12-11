import React, { useMemo, useState } from 'react';
import { Briefcase, Layers, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import {
  CurrentMember,
  SchoolClass,
  SchoolMajor,
  SchoolMember,
  Student,
} from '../types/rapor';

interface ClassesTabProps {
  currentMember: CurrentMember;
  majors: SchoolMajor[];
  classes: SchoolClass[];
  members: SchoolMember[];
  students: Student[];
  onCreateMajor: (payload: {
    code?: string;
    name: string;
    sortOrder: number;
  }) => Promise<void>;
  onUpdateMajor: (
    majorId: number,
    payload: { code?: string; name?: string; sortOrder?: number }
  ) => Promise<void>;
  onDeleteMajor: (majorId: number) => Promise<void>;
  onCreateClass: (payload: {
    name: string;
    majorId?: number | null;
    major?: string;
    phase: string;
    homeroomMemberId: number | null;
    sortOrder: number;
  }) => Promise<void>;
  onUpdateClass: (
    classId: number,
    payload: {
      name?: string;
      majorId?: number | null;
      major?: string;
      phase?: string;
      homeroomMemberId?: number | null;
      sortOrder?: number;
    }
  ) => Promise<void>;
  onDeleteClass: (classId: number) => Promise<void>;
  onOpenStudents?: () => void;
}

export const ClassesTab: React.FC<ClassesTabProps> = ({
  currentMember,
  majors,
  classes,
  members,
  students,
  onCreateMajor,
  onUpdateMajor,
  onDeleteMajor,
  onCreateClass,
  onUpdateClass,
  onDeleteClass,
  onOpenStudents,
}) => {
  // Modal Konsentrasi Keahlian (Tahap 1)
  const [showMajorModal, setShowMajorModal] = useState(false);
  const [editingMajor, setEditingMajor] = useState<SchoolMajor | null>(null);
  const [majorCode, setMajorCode] = useState('');
  const [majorName, setMajorName] = useState('');
  const [majorSortOrder, setMajorSortOrder] = useState(1);
  const [savingMajor, setSavingMajor] = useState(false);
  const [majorModalError, setMajorModalError] = useState<string | null>(null);
  const [majorTableError, setMajorTableError] = useState<string | null>(null);
  const [confirmDeleteMajorId, setConfirmDeleteMajorId] = useState<number | null>(null);
  const [deletingMajorId, setDeletingMajorId] = useState<number | null>(null);

  // Modal Kelas (Tahap 2)
  const [showClassModal, setShowClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [name, setName] = useState('');
  const [selectedMajorId, setSelectedMajorId] = useState<string>('');
  const [phase, setPhase] = useState('Fase E');
  const [homeroomMemberId, setHomeroomMemberId] = useState<string>('');
  const [sortOrder, setSortOrder] = useState(1);
  const [savingClass, setSavingClass] = useState(false);
  const [classModalError, setClassModalError] = useState<string | null>(null);
  const [confirmDeleteClassId, setConfirmDeleteClassId] = useState<number | null>(null);
  const [deletingClassId, setDeletingClassId] = useState<number | null>(null);
  const [classTableError, setClassTableError] = useState<string | null>(null);

  const visibleClasses = useMemo(() => {
    if (currentMember.isAdmin) return classes;
    return classes.filter((c) => currentMember.homeroomClassIds.includes(c.id));
  }, [classes, currentMember]);

  const totalStudentsInVisible = useMemo(() => {
    const classIds = new Set(visibleClasses.map((c) => c.id));
    return students.filter(
      (s) => s.classId !== null && s.classId !== undefined && classIds.has(s.classId)
    ).length;
  }, [visibleClasses, students]);

  const classCountByMajor = useMemo(() => {
    const counts = new Map<number, number>();
    for (const majorItem of majors) {
      const count = classes.filter(
        (cls) => cls.majorId === majorItem.id || (!cls.majorId && cls.major === majorItem.name)
      ).length;
      counts.set(majorItem.id, count);
    }
    return counts;
  }, [majors, classes]);

  const openNewMajorModal = () => {
    setEditingMajor(null);
    setMajorCode('');
    setMajorName('');
    setMajorSortOrder(majors.length + 1);
    setMajorModalError(null);
    setShowMajorModal(true);
  };

  const openEditMajorModal = (majorItem: SchoolMajor) => {
    setEditingMajor(majorItem);
    setMajorCode(majorItem.code);
    setMajorName(majorItem.name);
    setMajorSortOrder(majorItem.sortOrder);
    setMajorModalError(null);
    setShowMajorModal(true);
  };

  const handleSubmitMajor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!majorName.trim()) return;
    setSavingMajor(true);
    setMajorModalError(null);
    try {
      if (editingMajor) {
        await onUpdateMajor(editingMajor.id, {
          code: majorCode.trim().toUpperCase(),
          name: majorName.trim(),
          sortOrder: Number(majorSortOrder) || 1,
        });
      } else {
        await onCreateMajor({
          code: majorCode.trim().toUpperCase(),
          name: majorName.trim(),
          sortOrder: Number(majorSortOrder) || majors.length + 1,
        });
      }
      setShowMajorModal(false);
    } catch (err: unknown) {
      setMajorModalError(
        err instanceof Error ? err.message : 'Gagal menyimpan Konsentrasi Keahlian.'
      );
    } finally {
      setSavingMajor(false);
    }
  };

  const handleDeleteMajor = async (majorId: number) => {
    setMajorTableError(null);
    setDeletingMajorId(majorId);
    try {
      await onDeleteMajor(majorId);
      setConfirmDeleteMajorId(null);
    } catch (err: unknown) {
      setMajorTableError(
        err instanceof Error ? err.message : 'Gagal menghapus Konsentrasi Keahlian.'
      );
      setConfirmDeleteMajorId(null);
    } finally {
      setDeletingMajorId(null);
    }
  };

  const openNewClassModal = () => {
    setEditingClass(null);
    setName('');
    setSelectedMajorId(majors[0] ? String(majors[0].id) : '');
    setPhase('Fase E');
    setHomeroomMemberId('');
    setSortOrder(classes.length + 1);
    setClassModalError(null);
    setShowClassModal(true);
  };

  const openEditClassModal = (cls: SchoolClass) => {
    setEditingClass(cls);
    setName(cls.name);
    const matchedMajorId =
      cls.majorId ?? majors.find((m) => m.name === cls.major)?.id ?? null;
    setSelectedMajorId(matchedMajorId ? String(matchedMajorId) : '');
    setPhase(cls.phase);
    setHomeroomMemberId(cls.homeroomMemberId ? String(cls.homeroomMemberId) : '');
    setSortOrder(cls.sortOrder);
    setClassModalError(null);
    setShowClassModal(true);
  };

  const handleSubmitClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingClass(true);
    setClassModalError(null);
    try {
      const waliId = homeroomMemberId ? Number(homeroomMemberId) : null;
      const majorIdNum = selectedMajorId ? Number(selectedMajorId) : null;
      const selectedMajorObj = majorIdNum
        ? majors.find((m) => m.id === majorIdNum)
        : undefined;

      if (editingClass) {
        await onUpdateClass(editingClass.id, {
          name: name.trim(),
          majorId: majorIdNum,
          major: selectedMajorObj?.name ?? '',
          phase: phase.trim() || 'Fase E',
          homeroomMemberId: waliId,
          sortOrder: Number(sortOrder) || 1,
        });
      } else {
        await onCreateClass({
          name: name.trim(),
          majorId: majorIdNum,
          major: selectedMajorObj?.name ?? '',
          phase: phase.trim() || 'Fase E',
          homeroomMemberId: waliId,
          sortOrder: Number(sortOrder) || classes.length + 1,
        });
      }
      setShowClassModal(false);
    } catch (err: unknown) {
      setClassModalError(err instanceof Error ? err.message : 'Gagal menyimpan data kelas.');
    } finally {
      setSavingClass(false);
    }
  };

  const handleDeleteClass = async (classId: number) => {
    setClassTableError(null);
    setDeletingClassId(classId);
    try {
      await onDeleteClass(classId);
      setConfirmDeleteClassId(null);
    } catch (err: unknown) {
      setClassTableError(err instanceof Error ? err.message : 'Gagal menghapus kelas.');
      setConfirmDeleteClassId(null);
    } finally {
      setDeletingClassId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Data Kelas &amp; Konsentrasi Keahlian SMK
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {currentMember.isAdmin
              ? 'Tahap 1: input daftar Konsentrasi Keahlian secara manual terlebih dahulu. Tahap 2: pilih Konsentrasi tersebut saat menambah atau mengatur Data Kelas.'
              : 'Daftar kelas, konsentrasi keahlian, dan jumlah murid yang Anda ampu sebagai Wali Kelas.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenStudents && (
            <button
              type="button"
              onClick={onOpenStudents}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5" />
              Lihat Data Murid
            </button>
          )}
          {currentMember.isAdmin && (
            <button
              type="button"
              onClick={openNewClassModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Kelas
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Singkat */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Konsentrasi Keahlian</span>
            <Briefcase className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-1.5">
            {majors.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Kelas Aktif</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-1.5">
            {visibleClasses.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Murid Terdaftar</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-1.5">
            {totalStudentsInVisible}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Kelas Memiliki Wali Kelas</div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-1.5">
            {visibleClasses.filter((c) => c.homeroomMemberId !== null).length} /{' '}
            {visibleClasses.length}
          </p>
        </div>
      </div>

      {/* TAHAP 1: Daftar Konsentrasi Keahlian (Input Manual) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-950">
              1. Master Konsentrasi Keahlian (Input Manual Terlebih Dahulu)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Konsentrasi Keahlian yang diinput di sini otomatis tampil sebagai pilihan pada Data Kelas.
            </p>
          </div>
          {currentMember.isAdmin && (
            <button
              type="button"
              onClick={openNewMajorModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Konsentrasi Keahlian
            </button>
          )}
        </div>

        {majorTableError && (
          <div className="m-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
            {majorTableError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-2.5 w-14 text-center">No</th>
                <th className="px-4 py-2.5 w-28">Kode</th>
                <th className="px-4 py-2.5">Nama Konsentrasi Keahlian</th>
                <th className="px-4 py-2.5 text-right w-36">Digunakan Kelas</th>
                {currentMember.isAdmin && <th className="px-4 py-2.5 text-right w-28">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {majors.length === 0 ? (
                <tr>
                  <td
                    colSpan={currentMember.isAdmin ? 5 : 4}
                    className="px-4 py-7 text-center text-xs text-slate-500"
                  >
                    Belum ada Konsentrasi Keahlian yang diinput.{' '}
                    {currentMember.isAdmin
                      ? 'Klik "Tambah Konsentrasi Keahlian" untuk memasukkan jurusan SMK terlebih dahulu.'
                      : ''}
                  </td>
                </tr>
              ) : (
                majors.map((majorItem, idx) => {
                  const usedCount = classCountByMajor.get(majorItem.id) ?? 0;
                  return (
                    <tr key={majorItem.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 text-center font-mono tabular-nums text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-700">
                        {majorItem.code || '-'}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {majorItem.name}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs text-slate-700">
                        {usedCount} kelas
                      </td>
                      {currentMember.isAdmin && (
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditMajorModal(majorItem)}
                              aria-label={`Edit ${majorItem.name}`}
                              className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-md"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteMajorId === majorItem.id ? (
                              <button
                                type="button"
                                disabled={deletingMajorId === majorItem.id}
                                onClick={() => handleDeleteMajor(majorItem.id)}
                                className="px-2 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-60"
                              >
                                {deletingMajorId === majorItem.id ? 'Menghapus...' : 'Hapus?'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMajorId(majorItem.id)}
                                aria-label={`Hapus ${majorItem.name}`}
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {classTableError && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
          {classTableError}
        </div>
      )}

      {/* TAHAP 2: Tabel Data Kelas */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-950">2. Data Kelas &amp; Rombel</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Setiap kelas terhubung dengan Konsentrasi Keahlian dari daftar di atas.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 w-16 text-center">No</th>
                <th className="px-4 py-3">Nama Kelas</th>
                <th className="px-4 py-3">Konsentrasi Keahlian</th>
                <th className="px-3 py-3">Fase</th>
                <th className="px-4 py-3">Wali Kelas</th>
                <th className="px-3 py-3 text-right">Jumlah Murid</th>
                <th className="px-3 py-3 text-right">Rapor Terpublikasi</th>
                {currentMember.isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleClasses.length === 0 ? (
                <tr>
                  <td
                    colSpan={currentMember.isAdmin ? 8 : 7}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Belum ada data kelas yang tersedia.
                  </td>
                </tr>
              ) : (
                visibleClasses.map((cls, idx) => {
                  const wali = cls.homeroomMemberId
                    ? members.find((m) => m.id === cls.homeroomMemberId)
                    : undefined;
                  const linkedMajor = cls.majorId
                    ? majors.find((m) => m.id === cls.majorId)
                    : majors.find((m) => m.name === cls.major);
                  const displayMajorName = linkedMajor?.name || cls.major || '';
                  const classStudents = students.filter((s) => s.classId === cls.id);
                  const publishedCount = classStudents.filter((s) => s.isPublished).length;
                  return (
                    <tr key={cls.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-center font-mono tabular-nums text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-950">Kelas {cls.name}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          Urutan #{cls.sortOrder}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {displayMajorName ? (
                          <div>
                            <div className="text-xs font-medium text-slate-900">
                              {displayMajorName}
                            </div>
                            {linkedMajor?.code && (
                              <div className="text-[11px] font-mono text-slate-500">
                                {linkedMajor.code}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Belum dipilih</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs font-medium text-slate-700">{cls.phase}</td>
                      <td className="px-4 py-3">
                        {wali ? (
                          <div>
                            <div className="font-medium text-slate-900 text-xs">{wali.name}</div>
                            {wali.nip && (
                              <div className="text-[11px] font-mono text-slate-500">
                                NUPTK. {wali.nip}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Belum ditentukan</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {classStudents.length} murid
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        {publishedCount} / {classStudents.length}
                      </td>
                      {currentMember.isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditClassModal(cls)}
                              aria-label={`Edit Kelas ${cls.name}`}
                              className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-md"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteClassId === cls.id ? (
                              <button
                                type="button"
                                disabled={deletingClassId === cls.id}
                                onClick={() => handleDeleteClass(cls.id)}
                                className="px-2 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-60"
                              >
                                {deletingClassId === cls.id ? 'Menghapus...' : 'Hapus?'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteClassId(cls.id)}
                                aria-label={`Hapus Kelas ${cls.name}`}
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah / Edit Konsentrasi Keahlian */}
      {showMajorModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">
                {editingMajor ? 'Edit Konsentrasi Keahlian' : 'Tambah Konsentrasi Keahlian'}
              </h2>
              <button
                type="button"
                onClick={() => setShowMajorModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitMajor} className="p-6 space-y-4">
              {majorModalError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                  {majorModalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kode Singkat
                  </label>
                  <input
                    type="text"
                    value={majorCode}
                    onChange={(e) => setMajorCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: TKJ"
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Urutan Tampil
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={majorSortOrder}
                    onChange={(e) => setMajorSortOrder(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Konsentrasi Keahlian
                </label>
                <input
                  type="text"
                  required
                  value={majorName}
                  onChange={(e) => setMajorName(e.target.value)}
                  placeholder="Contoh: Teknik Komputer dan Jaringan"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowMajorModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingMajor}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
                >
                  {savingMajor ? 'Menyimpan...' : 'Simpan Konsentrasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Kelas */}
      {showClassModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">
                {editingClass ? `Edit Kelas ${editingClass.name}` : 'Tambah Kelas Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setShowClassModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitClass} className="p-6 space-y-4">
              {classModalError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                  {classModalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Kelas / Rombel
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: X TKJ 1, XI RPL 2"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fase Kurikulum Merdeka
                  </label>
                  <select
                    value={phase === 'Fase F' ? 'Fase F' : 'Fase E'}
                    onChange={(e) => setPhase(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                  >
                    <option value="Fase E">Fase E (Kelas X SMK)</option>
                    <option value="Fase F">Fase F (Kelas XI–XII SMK)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Konsentrasi Keahlian (SMK)
                </label>
                {majors.length === 0 ? (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-2">
                    <p>
                      Belum ada daftar Konsentrasi Keahlian. Silakan input Konsentrasi Keahlian terlebih dahulu agar muncul di pilihan kelas.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowClassModal(false);
                        openNewMajorModal();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded-md hover:bg-amber-100"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Input Konsentrasi Keahlian Sekarang
                    </button>
                  </div>
                ) : (
                  <select
                    value={selectedMajorId}
                    onChange={(e) => setSelectedMajorId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                  >
                    <option value="">-- Pilih Konsentrasi Keahlian --</option>
                    {majors.map((m) => (
                      <option key={m.id} value={String(m.id)}>
                        {m.code ? `${m.code} — ` : ''}
                        {m.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Wali Kelas (Opsional)
                  </label>
                  <select
                    value={homeroomMemberId}
                    onChange={(e) => setHomeroomMemberId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                  >
                    <option value="">-- Belum Ditentukan --</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Urutan Tampil
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
              </div>

              {editingClass && (
                <p className="text-[11px] text-slate-500">
                  Jika nama kelas diubah, nama kelas pada seluruh biodata murid di kelas ini otomatis diperbarui.
                </p>
              )}

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowClassModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingClass}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
                >
                  {savingClass ? 'Menyimpan...' : 'Simpan Kelas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
