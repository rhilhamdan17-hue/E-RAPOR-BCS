import React, { useState } from 'react';
import { ListChecks, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  CurrentMember,
  LearningCompetency,
  LearningObjective,
  SUBJECT_CATEGORIES,
  Subject,
  deriveTemplatesFromCpTp,
  normalizeSubjectCategory,
  sortSubjectCategories,
} from '../types/rapor';

interface SubjectsTabProps {
  currentMember: CurrentMember;
  subjects: Subject[];
  competencies: LearningCompetency[];
  objectives: LearningObjective[];
  onCreateSubject: (data: Partial<Subject>) => Promise<void>;
  onUpdateSubject: (id: number, data: Partial<Subject>) => Promise<void>;
  onDeleteSubject: (id: number) => Promise<void>;
  onOpenCpTp: (subjectId: number) => void;
}

const EMPTY_SUBJECT = {
  code: '',
  name: '',
  category: 'Kelompok A (Umum)',
  kktp: 75,
  teacherName: '',
  sortOrder: 10,
  tpHighTemplate: '',
  tpLowTemplate: '',
};

export const SubjectsTab: React.FC<SubjectsTabProps> = ({
  currentMember,
  subjects,
  competencies,
  objectives,
  onCreateSubject,
  onUpdateSubject,
  onDeleteSubject,
  onOpenCpTp,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [form, setForm] = useState(EMPTY_SUBJECT);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const canEditSubject = (subjectId: number) =>
    currentMember.isAdmin ||
    currentMember.assignments.some((a) => a.subjectId === subjectId);

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY_SUBJECT, sortOrder: subjects.length + 1 });
    setErrorMsg(null);
    setShowModal(true);
  };

  const openEdit = (subj: Subject) => {
    const subjCps = competencies.filter((c) => c.subjectId === subj.id);
    const subjTps = objectives.filter((t) => t.subjectId === subj.id);
    const derived = deriveTemplatesFromCpTp(
      subjCps,
      subjTps,
      subj.tpHighTemplate,
      subj.tpLowTemplate
    );

    setEditing(subj);
    setForm({
      code: subj.code,
      name: subj.name,
      category: normalizeSubjectCategory(subj.category),
      kktp: subj.kktp,
      teacherName: subj.teacherName,
      sortOrder: subj.sortOrder,
      tpHighTemplate: derived.tpHighTemplate,
      tpLowTemplate: derived.tpLowTemplate,
    });
    setErrorMsg(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (editing) {
        await onUpdateSubject(editing.id, form);
      } else {
        await onCreateSubject(form);
      }
      setShowModal(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan mata pelajaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Mata Pelajaran &amp; Template Tujuan Pembelajaran
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Atur daftar mata pelajaran SMK (Kelompok A Umum &amp; Kelompok B Konsentrasi Keahlian), nilai KKTP, dan template capaian kompetensi otomatis.
          </p>
        </div>
        {currentMember.isAdmin && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Mapel
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 w-16 text-center">Urut</th>
                <th className="px-3 py-3 w-24">Kode</th>
                <th className="px-4 py-3">Mata Pelajaran &amp; Template TP</th>
                <th className="px-3 py-3">Kelompok</th>
                <th className="px-3 py-3 text-right">KKTP</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subjects.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada mata pelajaran.
                  </td>
                </tr>
              ) : (
                (() => {
                  const categoryOrder = sortSubjectCategories(
                    Array.from(new Set(subjects.map((s) => normalizeSubjectCategory(s.category))))
                  );
                  const orderedSubjects = [...subjects].sort((a, b) => {
                    const catA = categoryOrder.indexOf(normalizeSubjectCategory(a.category));
                    const catB = categoryOrder.indexOf(normalizeSubjectCategory(b.category));
                    if (catA !== catB) return catA - catB;
                    return a.sortOrder - b.sortOrder;
                  });
                  return orderedSubjects.map((subj) => {
                  const editable = canEditSubject(subj.id);
                  const subjCps = competencies.filter((c) => c.subjectId === subj.id);
                  const subjTps = objectives.filter((t) => t.subjectId === subj.id);
                  const cpCount = subjCps.length;
                  const tpCount = subjTps.length;
                  const derived = deriveTemplatesFromCpTp(
                    subjCps,
                    subjTps,
                    subj.tpHighTemplate,
                    subj.tpLowTemplate
                  );
                  return (
                    <tr key={subj.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-600">
                        {subj.sortOrder}
                      </td>
                      <td className="px-3 py-3 font-mono font-semibold text-slate-900">
                        {subj.code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-950">{subj.name}</div>
                        <div className="text-xs text-slate-500 mt-1 tabular-nums">
                          {cpCount} CP · {tpCount} TP
                          {derived.tpHighTemplate
                            ? ` · Otomatis CP/TP: ${derived.tpHighTemplate}`
                            : ' · Belum ada CP & TP'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700">
                        {normalizeSubjectCategory(subj.category)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-950">
                        {subj.kktp}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenCpTp(subj.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap"
                          >
                            <ListChecks className="w-3.5 h-3.5" />
                            CP &amp; TP
                          </button>
                          {editable ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(subj)}
                                aria-label={`Edit ${subj.name}`}
                                className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-md"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            {currentMember.isAdmin &&
                              (confirmDeleteId === subj.id ? (
                                <button
                                  type="button"
                                  disabled={deletingId === subj.id}
                                  onClick={async () => {
                                    setDeletingId(subj.id);
                                    try {
                                      await onDeleteSubject(subj.id);
                                      setConfirmDeleteId(null);
                                    } finally {
                                      setDeletingId(null);
                                    }
                                  }}
                                  className="px-2 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-60"
                                >
                                  {deletingId === subj.id ? 'Menghapus...' : 'Hapus?'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(subj.id)}
                                  aria-label={`Hapus ${subj.name}`}
                                  className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">Lihat Saja</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                });
                })()
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">
                {editing ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                  {errorMsg}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kode Mapel
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!currentMember.isAdmin}
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Urutan Tampil
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    disabled={!currentMember.isAdmin}
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 1 })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Mata Pelajaran
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!currentMember.isAdmin}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kelompok Rapor
                  </label>
                  <select
                    disabled={!currentMember.isAdmin}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-blue-800"
                  >
                    {SUBJECT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    {!(SUBJECT_CATEGORIES as readonly string[]).includes(form.category) && (
                      <option value={form.category}>{form.category}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    KKTP (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={form.kktp}
                    onChange={(e) => setForm({ ...form, kktp: Number(e.target.value) || 75 })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div className="sm:col-span-2 pt-2 border-t border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      Template Otomatis dari CP &amp; TP
                    </span>
                    {editing && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowModal(false);
                          onOpenCpTp(editing.id);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 hover:underline"
                      >
                        <ListChecks className="w-3.5 h-3.5" />
                        Ubah Daftar CP &amp; TP
                      </button>
                    )}
                  </div>

                  {editing ? (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Template TP Tercapai (Otomatis dari CP &amp; TP)
                        </label>
                        <textarea
                          rows={2}
                          readOnly
                          value={
                            form.tpHighTemplate ||
                            'Belum ada CP & TP yang diinput. Tambahkan di menu 1. CP & TP Mapel agar terisi otomatis.'
                          }
                          className="w-full px-3 py-2 text-xs bg-slate-50 text-slate-700 border border-slate-200 rounded-lg focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Template TP Perlu Pendampingan (Otomatis dari CP &amp; TP)
                        </label>
                        <textarea
                          rows={2}
                          readOnly
                          value={
                            form.tpLowTemplate ||
                            'Belum ada CP & TP yang diinput. Tambahkan di menu 1. CP & TP Mapel agar terisi otomatis.'
                          }
                          className="w-full px-3 py-2 text-xs bg-slate-50 text-slate-700 border border-slate-200 rounded-lg focus:outline-none"
                        />
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
                      Template TP Tercapai dan Template TP Perlu Pendampingan akan terisi secara otomatis setelah Anda menginput CP dan TP untuk mata pelajaran ini di menu 1. CP &amp; TP Mapel.
                    </p>
                  )}
                </div>
              </div>
              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Mapel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
