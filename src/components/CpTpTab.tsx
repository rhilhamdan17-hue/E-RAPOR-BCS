import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Lock, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  CurrentMember,
  LearningCompetency,
  LearningObjective,
  Subject,
} from '../types/rapor';

interface CpTpTabProps {
  currentMember: CurrentMember;
  subjects: Subject[];
  competencies: LearningCompetency[];
  objectives: LearningObjective[];
  initialSubjectId?: number;
  onCreateCp: (payload: {
    subjectId: number;
    element?: string;
    code: string;
    phase: string;
    description: string;
    sortOrder: number;
  }) => Promise<LearningCompetency | void>;
  onUpdateCp: (
    cpId: number,
    payload: {
      element?: string;
      code?: string;
      phase?: string;
      description?: string;
      sortOrder?: number;
    }
  ) => Promise<void>;
  onDeleteCp: (cpId: number) => Promise<void>;
  onCreateTp: (payload: {
    subjectId: number;
    competencyId: number;
    code: string;
    description: string;
    sortOrder: number;
  }) => Promise<void>;
  onUpdateTp: (
    tpId: number,
    payload: { code?: string; description?: string; sortOrder?: number }
  ) => Promise<void>;
  onDeleteTp: (tpId: number) => Promise<void>;
  onSeedCpTp: (subjectId: number) => Promise<void>;
  onClearSubjectCpTp?: (subjectId: number) => Promise<void>;
  onOpenGrades?: () => void;
}

const PHASE_FILTERS = ['Semua Fase', 'Fase E', 'Fase F'] as const;

export const CpTpTab: React.FC<CpTpTabProps> = ({
  currentMember,
  subjects,
  competencies,
  objectives,
  initialSubjectId,
  onCreateCp,
  onUpdateCp,
  onDeleteCp,
  onCreateTp,
  onUpdateTp,
  onDeleteTp,
  onSeedCpTp,
  onClearSubjectCpTp,
  onOpenGrades,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(
    initialSubjectId || subjects[0]?.id || 0
  );
  const [phaseFilter, setPhaseFilter] = useState<string>('Semua Fase');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [clearingSubject, setClearingSubject] = useState(false);
  const [confirmClearSubject, setConfirmClearSubject] = useState(false);

  // Modal Tambah/Edit Elemen & CP (+ TP awal opsional)
  const [showCpModal, setShowCpModal] = useState(false);
  const [editingCp, setEditingCp] = useState<LearningCompetency | null>(null);
  const [cpElement, setCpElement] = useState('');
  const [cpCode, setCpCode] = useState('CP-1');
  const [cpPhase, setCpPhase] = useState('Fase E');
  const [cpDesc, setCpDesc] = useState('');
  const [cpSort, setCpSort] = useState(1);
  const [initialTpCode, setInitialTpCode] = useState('TP-1.1');
  const [initialTpDesc, setInitialTpDesc] = useState('');
  const [savingCp, setSavingCp] = useState(false);

  // Inline Tambah TP per CP
  const [addingTpForCpId, setAddingTpForCpId] = useState<number | null>(null);
  const [newTpCode, setNewTpCode] = useState('');
  const [newTpDesc, setNewTpDesc] = useState('');
  const [savingNewTp, setSavingNewTp] = useState(false);

  // Inline Edit TP
  const [editingTpId, setEditingTpId] = useState<number | null>(null);
  const [editTpCode, setEditTpCode] = useState('');
  const [editTpDesc, setEditTpDesc] = useState('');
  const [savingEditTp, setSavingEditTp] = useState(false);

  // Confirm delete states
  const [confirmDeleteCpId, setConfirmDeleteCpId] = useState<number | null>(null);
  const [confirmDeleteTpId, setConfirmDeleteTpId] = useState<number | null>(null);
  const [deletingCpId, setDeletingCpId] = useState<number | null>(null);
  const [deletingTpId, setDeletingTpId] = useState<number | null>(null);

  useEffect(() => {
    if (initialSubjectId && subjects.some((s) => s.id === initialSubjectId)) {
      setSelectedSubjectId(initialSubjectId);
    } else if (subjects.length > 0 && !subjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [initialSubjectId, subjects, selectedSubjectId]);

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) ?? null;

  const canEditSelected = useMemo(() => {
    if (!activeSubject) return false;
    return (
      currentMember.isAdmin ||
      currentMember.assignments.some((a) => a.subjectId === activeSubject.id)
    );
  }, [currentMember, activeSubject]);

  const subjectCps = useMemo(() => {
    return competencies
      .filter((cp) => cp.subjectId === selectedSubjectId)
      .filter((cp) => {
        if (phaseFilter === 'Semua Fase') return true;
        return cp.phase === phaseFilter || cp.phase === 'Semua';
      });
  }, [competencies, selectedSubjectId, phaseFilter]);

  const existingElements = useMemo(() => {
    const unique = new Set<string>();
    competencies
      .filter((cp) => cp.subjectId === selectedSubjectId)
      .forEach((cp) => {
        if (cp.element && cp.element.trim()) unique.add(cp.element.trim());
      });
    return Array.from(unique);
  }, [competencies, selectedSubjectId]);

  const allSubjectCpsCount = useMemo(
    () => competencies.filter((cp) => cp.subjectId === selectedSubjectId).length,
    [competencies, selectedSubjectId]
  );

  const openNewCpModal = () => {
    const nextNum = allSubjectCpsCount + 1;
    setEditingCp(null);
    setCpElement('');
    setCpCode(`CP-${nextNum}`);
    setCpPhase(phaseFilter !== 'Semua Fase' ? phaseFilter : 'Fase E');
    setCpDesc('');
    setCpSort(nextNum);
    setInitialTpCode(`TP-${nextNum}.1`);
    setInitialTpDesc('');
    setShowCpModal(true);
    setFeedback(null);
  };

  const openEditCpModal = (cp: LearningCompetency) => {
    setEditingCp(cp);
    setCpElement(cp.element ?? '');
    setCpCode(cp.code);
    setCpPhase(cp.phase);
    setCpDesc(cp.description);
    setCpSort(cp.sortOrder);
    setInitialTpCode('');
    setInitialTpDesc('');
    setShowCpModal(true);
    setFeedback(null);
  };

  const handleSaveCp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !cpDesc.trim()) return;
    setSavingCp(true);
    setFeedback(null);
    try {
      if (editingCp) {
        await onUpdateCp(editingCp.id, {
          element: cpElement.trim(),
          code: cpCode.trim(),
          phase: cpPhase,
          description: cpDesc.trim(),
          sortOrder: cpSort,
        });
        setFeedback({ type: 'ok', text: `Elemen & ${cpCode} berhasil diperbarui.` });
      } else {
        const createdCp = await onCreateCp({
          subjectId: activeSubject.id,
          element: cpElement.trim(),
          code: cpCode.trim(),
          phase: cpPhase,
          description: cpDesc.trim(),
          sortOrder: cpSort,
        });
        if (createdCp && initialTpDesc.trim()) {
          await onCreateTp({
            subjectId: activeSubject.id,
            competencyId: createdCp.id,
            code: initialTpCode.trim() || `TP-${cpSort}.1`,
            description: initialTpDesc.trim(),
            sortOrder: 1,
          });
          setFeedback({
            type: 'ok',
            text: `Elemen, ${cpCode}, dan TP awal berhasil ditambahkan.`,
          });
        } else {
          setFeedback({ type: 'ok', text: `Elemen & ${cpCode} berhasil ditambahkan.` });
        }
      }
      setShowCpModal(false);
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan Elemen & CP.',
      });
    } finally {
      setSavingCp(false);
    }
  };

  const startAddingTp = (cp: LearningCompetency) => {
    const existingCount = objectives.filter((t) => t.competencyId === cp.id).length;
    const cpNum = cp.code.replace(/[^0-9]/g, '') || String(cp.sortOrder);
    setAddingTpForCpId(cp.id);
    setNewTpCode(`TP-${cpNum}.${existingCount + 1}`);
    setNewTpDesc('');
    setEditingTpId(null);
  };

  const handleSaveNewTp = async (cp: LearningCompetency) => {
    if (!activeSubject || !newTpDesc.trim()) return;
    const existingCount = objectives.filter((t) => t.competencyId === cp.id).length;
    setSavingNewTp(true);
    setFeedback(null);
    try {
      await onCreateTp({
        subjectId: activeSubject.id,
        competencyId: cp.id,
        code: newTpCode.trim() || `TP-${cp.sortOrder}.${existingCount + 1}`,
        description: newTpDesc.trim(),
        sortOrder: existingCount + 1,
      });
      setAddingTpForCpId(null);
      setNewTpDesc('');
      setFeedback({ type: 'ok', text: `TP ${newTpCode} berhasil ditambahkan ke ${cp.code}.` });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menambah TP.',
      });
    } finally {
      setSavingNewTp(false);
    }
  };

  const startEditTp = (tp: LearningObjective) => {
    setEditingTpId(tp.id);
    setEditTpCode(tp.code);
    setEditTpDesc(tp.description);
    setAddingTpForCpId(null);
  };

  const handleSaveEditTp = async (tpId: number) => {
    if (!editTpDesc.trim()) return;
    setSavingEditTp(true);
    setFeedback(null);
    try {
      await onUpdateTp(tpId, {
        code: editTpCode.trim(),
        description: editTpDesc.trim(),
      });
      setEditingTpId(null);
      setFeedback({ type: 'ok', text: `TP ${editTpCode} berhasil diperbarui.` });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memperbarui TP.',
      });
    } finally {
      setSavingEditTp(false);
    }
  };

  const handleSeedInitial = async () => {
    if (!activeSubject) return;
    setSeeding(true);
    setFeedback(null);
    try {
      await onSeedCpTp(activeSubject.id);
      setFeedback({
        type: 'ok',
        text: `Elemen, CP & TP awal untuk ${activeSubject.name} berhasil dibuat. Anda dapat mengubah atau menambahkannya kapan saja.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuat CP & TP awal.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleClearSubjectCpTp = async () => {
    if (!activeSubject || !onClearSubjectCpTp) return;
    setClearingSubject(true);
    setFeedback(null);
    try {
      await onClearSubjectCpTp(activeSubject.id);
      setConfirmClearSubject(false);
      setFeedback({
        type: 'ok',
        text: `Seluruh Elemen, CP & TP untuk mata pelajaran ${activeSubject.name} berhasil dikosongkan.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengosongkan Elemen, CP & TP.',
      });
    } finally {
      setClearingSubject(false);
    }
  };

  if (subjects.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Belum ada mata pelajaran yang tersedia untuk akun Anda.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold text-blue-800">
            Tahap 1 dari 2 · Siapkan Elemen, CP &amp; TP Terlebih Dahulu
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 mt-0.5">
            Elemen, Capaian Pembelajaran (CP) &amp; Tujuan Pembelajaran (TP)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Isi secara berurutan: <strong>Elemen</strong> → <strong>CP</strong> → <strong>TP</strong> sebelum mengisi nilai akhir rapor. Deskripsi capaian otomatis disesuaikan: &lt; 75 Perlu Bimbingan, 75–79 Cukup, 80–89 Baik, 90–100 Sangat Baik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenGrades && (
            <button
              type="button"
              onClick={onOpenGrades}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Tahap 2: Input Nilai Rapor
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {canEditSelected && activeSubject && (
            <button
              type="button"
              onClick={openNewCpModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Elemen &amp; CP
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="cptp-subject-select" className="block text-xs font-semibold text-slate-600 mb-1">
              Mata Pelajaran
            </label>
            <select
              id="cptp-subject-select"
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(Number(e.target.value));
                setAddingTpForCpId(null);
                setEditingTpId(null);
                setConfirmClearSubject(false);
                setFeedback(null);
              }}
              className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 min-w-[270px]"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1">
              Filter Fase / Tingkatan
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {PHASE_FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setPhaseFilter(f)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    phaseFilter === f
                      ? 'bg-white text-slate-950 font-semibold shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEditSelected && activeSubject && allSubjectCpsCount > 0 && onClearSubjectCpTp && (
            confirmClearSubject ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={clearingSubject}
                  onClick={handleClearSubjectCpTp}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60"
                >
                  {clearingSubject ? 'Mengosongkan...' : 'Ya, Kosongkan Mapel Ini'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearSubject(false)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearSubject(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Kosongkan Elemen, CP &amp; TP
              </button>
            )
          )}

          {!canEditSelected && activeSubject && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              Mode Lihat Saja (diampu Guru Mapel lain)
            </div>
          )}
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

      {/* Elemen, CP & TP Cards */}
      {subjectCps.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Belum ada Elemen &amp; Capaian Pembelajaran (CP) pada{' '}
            <span className="font-semibold text-slate-900">{activeSubject?.name}</span>
            {phaseFilter !== 'Semua Fase' ? ` untuk filter ${phaseFilter}` : ''}.
          </p>
          {canEditSelected && activeSubject && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={openNewCpModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Elemen &amp; CP Pertama
              </button>
              {allSubjectCpsCount === 0 && (
                <button
                  type="button"
                  onClick={handleSeedInitial}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {seeding ? 'Membuat CP & TP...' : 'Buat Elemen, CP & TP Awal dari Template'}
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {subjectCps.map((cp) => {
            const cpObjectives = objectives.filter((t) => t.competencyId === cp.id);
            return (
              <div
                key={cp.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                {/* Elemen & CP Header */}
                <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4 bg-slate-50/60">
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="font-mono font-bold text-slate-950">{cp.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {cp.phase === 'Semua' ? 'Semua Fase (Kelas X, XI, XII)' : cp.phase}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{cpObjectives.length} Tujuan Pembelajaran</span>
                    </div>
                    <div className="text-xs font-semibold text-blue-900">
                      Elemen:{' '}
                      <span className="text-slate-950">
                        {cp.element?.trim() ? cp.element : 'Belum diisi (klik ikon edit)'}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 leading-relaxed">
                      {cp.description}
                    </p>
                  </div>

                  {canEditSelected && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startAddingTp(cp)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah TP
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditCpModal(cp)}
                        aria-label={`Edit ${cp.code}`}
                        className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 rounded-md"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteCpId === cp.id ? (
                        <button
                          type="button"
                          disabled={deletingCpId === cp.id}
                          onClick={async () => {
                            setDeletingCpId(cp.id);
                            try {
                              await onDeleteCp(cp.id);
                              setConfirmDeleteCpId(null);
                            } finally {
                              setDeletingCpId(null);
                            }
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-60"
                        >
                          {deletingCpId === cp.id ? 'Menghapus...' : 'Hapus CP?'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCpId(cp.id)}
                          aria-label={`Hapus ${cp.code}`}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* TP List inside CP */}
                <div className="divide-y divide-slate-100">
                  {cpObjectives.length === 0 && addingTpForCpId !== cp.id ? (
                    <div className="px-6 py-5 text-xs text-slate-500 flex items-center justify-between">
                      <span>Belum ada Tujuan Pembelajaran (TP) pada {cp.code}.</span>
                      {canEditSelected && (
                        <button
                          type="button"
                          onClick={() => startAddingTp(cp)}
                          className="text-xs font-semibold text-blue-800 hover:underline"
                        >
                          + Tambah TP Sekarang
                        </button>
                      )}
                    </div>
                  ) : (
                    cpObjectives.map((tp) => (
                      <div key={tp.id} className="px-6 py-3 flex items-start justify-between gap-4 hover:bg-slate-50/70">
                        {editingTpId === tp.id ? (
                          <div className="flex-1 flex flex-wrap items-start gap-2">
                            <input
                              type="text"
                              value={editTpCode}
                              onChange={(e) => setEditTpCode(e.target.value.toUpperCase())}
                              className="w-24 px-2.5 py-1.5 text-xs font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:border-blue-800"
                              placeholder="TP-1.1"
                            />
                            <input
                              type="text"
                              value={editTpDesc}
                              onChange={(e) => setEditTpDesc(e.target.value)}
                              className="flex-1 min-w-[240px] px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-800"
                              placeholder="Deskripsi Tujuan Pembelajaran..."
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingEditTp}
                                onClick={() => handleSaveEditTp(tp.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-md disabled:opacity-60"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTpId(null)}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-baseline gap-3 text-sm">
                              <span className="font-mono text-xs font-semibold text-slate-700 shrink-0 w-16">
                                {tp.code}
                              </span>
                              <span className="text-slate-800 leading-relaxed text-[13px]">
                                {tp.description}
                              </span>
                            </div>

                            {canEditSelected && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => startEditTp(tp)}
                                  aria-label={`Edit ${tp.code}`}
                                  className="p-1.5 text-slate-500 hover:text-slate-950 hover:bg-slate-100 rounded-md"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {confirmDeleteTpId === tp.id ? (
                                  <button
                                    type="button"
                                    disabled={deletingTpId === tp.id}
                                    onClick={async () => {
                                      setDeletingTpId(tp.id);
                                      try {
                                        await onDeleteTp(tp.id);
                                        setConfirmDeleteTpId(null);
                                      } finally {
                                        setDeletingTpId(null);
                                      }
                                    }}
                                    className="px-2 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-60"
                                  >
                                    {deletingTpId === tp.id ? 'Menghapus...' : 'Hapus?'}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteTpId(tp.id)}
                                    aria-label={`Hapus ${tp.code}`}
                                    className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ))
                  )}

                  {/* Inline Tambah TP Form */}
                  {addingTpForCpId === cp.id && (
                    <div className="px-6 py-4 bg-blue-50/40 flex flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        value={newTpCode}
                        onChange={(e) => setNewTpCode(e.target.value.toUpperCase())}
                        placeholder="Kode TP (TP-1.1)"
                        className="w-28 px-2.5 py-2 text-xs font-mono uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                      />
                      <input
                        type="text"
                        value={newTpDesc}
                        onChange={(e) => setNewTpDesc(e.target.value)}
                        placeholder="Tuliskan Tujuan Pembelajaran (misal: menganalisis struktur teks eksposisi secara logis)"
                        className="flex-1 min-w-[260px] px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingNewTp || !newTpDesc.trim()}
                          onClick={() => handleSaveNewTp(cp)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60 whitespace-nowrap"
                        >
                          {savingNewTp ? 'Menyimpan...' : 'Simpan TP'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingTpForCpId(null)}
                          className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200/70 rounded-lg"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Elemen, CP (& TP Awal) */}
      {showCpModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">
                {editingCp ? `Edit Elemen & ${editingCp.code}` : 'Tambah Elemen, CP & TP'}
              </h2>
              <button
                type="button"
                onClick={() => setShowCpModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCp} className="p-6 space-y-4">
              {/* 1. Elemen */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  1. Elemen
                </label>
                <input
                  type="text"
                  required
                  list="cp-element-suggestions"
                  value={cpElement}
                  onChange={(e) => setCpElement(e.target.value)}
                  placeholder="Contoh: Keselamatan dan Kesehatan Kerja (K3LH), Pemahaman Konsep, atau Menyimak"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
                <datalist id="cp-element-suggestions">
                  {existingElements.map((el) => (
                    <option key={el} value={el} />
                  ))}
                </datalist>
              </div>

              {/* 2. CP */}
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="text-xs font-bold text-slate-900">
                  2. Capaian Pembelajaran (CP)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kode CP
                    </label>
                    <input
                      type="text"
                      required
                      value={cpCode}
                      onChange={(e) => setCpCode(e.target.value.toUpperCase())}
                      placeholder="CP-1"
                      className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Fase / Tingkatan
                    </label>
                    <select
                      value={cpPhase === 'Fase F' ? 'Fase F' : 'Fase E'}
                      onChange={(e) => setCpPhase(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                    >
                      <option value="Fase E">Fase E (Kelas X)</option>
                      <option value="Fase F">Fase F (Kelas XI &amp; XII)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Urutan
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={cpSort}
                      onChange={(e) => setCpSort(Number(e.target.value) || 1)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Deskripsi Capaian Pembelajaran (CP)
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={cpDesc}
                    onChange={(e) => setCpDesc(e.target.value)}
                    placeholder="Contoh: Pada akhir fase E, peserta didik mampu menerapkan prosedur K3LH serta merakit dan mengkonfigurasi perangkat jaringan..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
              </div>

              {/* 3. TP Awal (hanya saat tambah baru) */}
              {!editingCp && (
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900">
                    3. Tujuan Pembelajaran (TP) Pertama (Opsional — dapat ditambah lagi di kartu CP)
                  </div>
                  <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
                    <input
                      type="text"
                      value={initialTpCode}
                      onChange={(e) => setInitialTpCode(e.target.value.toUpperCase())}
                      placeholder="TP-1.1"
                      className="w-28 px-3 py-2 text-xs font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 shrink-0"
                    />
                    <input
                      type="text"
                      value={initialTpDesc}
                      onChange={(e) => setInitialTpDesc(e.target.value)}
                      placeholder="Tuliskan Tujuan Pembelajaran pertama untuk CP ini..."
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                    />
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCpModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCp}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
                >
                  {savingCp ? 'Menyimpan...' : editingCp ? 'Simpan Perubahan' : 'Simpan Elemen & CP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
