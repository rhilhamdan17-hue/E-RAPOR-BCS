import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, GraduationCap, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { CurrentMember, SchoolClass, Student } from '../types/rapor';

interface StudentsTabProps {
  currentMember: CurrentMember;
  classes: SchoolClass[];
  students: Student[];
  onCreateStudent: (data: Partial<Student>) => Promise<void>;
  onUpdateStudent: (id: number, data: Partial<Student>) => Promise<void>;
  onDeleteStudent: (id: number) => Promise<void>;
  onBatchImport: (rows: Array<Record<string, string>>) => Promise<void>;
  onOpenStudentReport: (studentId: number) => void;
  onOpenPromotionModal?: () => void;
}

const EMPTY_FORM = {
  nis: '',
  nisn: '',
  fullName: '',
  gender: 'L',
  birthPlace: 'Jakarta',
  birthDate: '2010-01-01',
  religion: 'Islam',
  classId: 0,
  className: 'X',
  parentName: '',
  address: '',
  accessCode: '',
  isPublished: false,
};

export const StudentsTab: React.FC<StudentsTabProps> = ({
  currentMember,
  classes,
  students,
  onCreateStudent,
  onUpdateStudent,
  onDeleteStudent,
  onBatchImport,
  onOpenStudentReport,
  onOpenPromotionModal,
}) => {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<number | 'all'>('all');
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    classId: classes[0]?.id ?? 0,
    className: classes[0]?.name ?? 'X',
  });
  const [importText, setImportText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyPublishId, setBusyPublishId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const manageableClasses = useMemo(() => {
    if (currentMember.isAdmin) return classes;
    return classes.filter((c) => currentMember.homeroomClassIds.includes(c.id));
  }, [classes, currentMember]);

  const canManageAnyClass = manageableClasses.length > 0;

  const canManageStudent = (st: Student) =>
    currentMember.isAdmin ||
    (st.classId !== null &&
      st.classId !== undefined &&
      currentMember.homeroomClassIds.includes(st.classId));

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q)
      );
    });
  }, [students, search, classFilter]);

  const openNewModal = () => {
    const defaultCls = manageableClasses[0] ?? classes[0];
    setEditingStudent(null);
    setForm({
      ...EMPTY_FORM,
      classId: defaultCls?.id ?? 0,
      className: defaultCls?.name ?? 'X',
    });
    setErrorMsg(null);
    setShowFormModal(true);
  };

  const openEditModal = (st: Student) => {
    setEditingStudent(st);
    setForm({
      nis: st.nis,
      nisn: st.nisn,
      fullName: st.fullName,
      gender: st.gender,
      birthPlace: st.birthPlace,
      birthDate: st.birthDate,
      religion: st.religion,
      classId: st.classId ?? classes[0]?.id ?? 0,
      className: st.className,
      parentName: st.parentName,
      address: st.address,
      accessCode: st.accessCode,
      isPublished: st.isPublished,
    });
    setErrorMsg(null);
    setShowFormModal(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const targetCls = classes.find((c) => c.id === form.classId);
      const payload = {
        ...form,
        className: targetCls?.name ?? form.className,
      };
      if (editingStudent) {
        await onUpdateStudent(editingStudent.id, payload);
      } else {
        await onCreateStudent(payload);
      }
      setShowFormModal(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data murid.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const lines = importText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setErrorMsg('Tempel minimal satu baris data murid.');
      return;
    }

    const fallbackCls = manageableClasses[0]?.name ?? 'X';
    const parsedRows = lines.map((line) => {
      const parts = line.includes('\t') ? line.split('\t') : line.split(',');
      return {
        nis: (parts[0] ?? '').trim(),
        nisn: (parts[1] ?? '').trim(),
        fullName: (parts[2] ?? '').trim(),
        gender: (parts[3] ?? 'L').trim(),
        birthPlace: (parts[4] ?? 'Jakarta').trim(),
        birthDate: (parts[5] ?? '2010-01-01').trim(),
        religion: (parts[6] ?? 'Islam').trim(),
        className: (parts[7] ?? fallbackCls).trim(),
        parentName: (parts[8] ?? '-').trim(),
        address: (parts[9] ?? '-').trim(),
      };
    });

    const valid = parsedRows.filter((r) => r.nis && r.nisn && r.fullName);
    if (valid.length === 0) {
      setErrorMsg('Format kolom tidak sesuai. Minimal isi NIS, NISN, dan Nama Lengkap.');
      return;
    }

    setSubmitting(true);
    try {
      await onBatchImport(valid);
      setImportText('');
      setShowImportModal(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengimpor data murid.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Data Murid</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola biodata murid lintas kelas ({classes.map((c) => c.name).join(', ')}) dan status publikasi rapor di portal NISN.
          </p>
        </div>
        {canManageAnyClass && (
          <div className="flex flex-wrap items-center gap-2.5">
            {currentMember.isAdmin && onOpenPromotionModal && (
              <button
                type="button"
                onClick={onOpenPromotionModal}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Kenaikan Kelas Otomatis
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setShowImportModal(true);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Impor dari Excel / CSV
            </button>
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Murid
            </button>
          </div>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIS, atau NISN..."
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setClassFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              classFilter === 'all'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua ({students.length})
          </button>
          {classes.map((cls) => (
            <button
              key={cls.id}
              type="button"
              onClick={() => setClassFilter(cls.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                classFilter === cls.id
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cls.name} ({students.filter((s) => s.classId === cls.id).length})
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Nama &amp; Identitas</th>
                <th className="px-3 py-3">Kelas</th>
                <th className="px-3 py-3">NIS / NISN</th>
                <th className="px-3 py-3 text-center">L/P</th>
                <th className="px-3 py-3">Publikasi</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    Tidak ada peserta didik yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st) => {
                  const allowed = canManageStudent(st);
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-950">{st.fullName}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {st.birthPlace}, {st.birthDate} · Orang Tua: {st.parentName}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div className="font-semibold text-slate-900">{st.className}</div>
                        {(() => {
                          const cls = classes.find((c) => c.id === st.classId);
                          return cls?.major ? (
                            <div className="text-[11px] text-slate-500 mt-0.5">{cls.major}</div>
                          ) : null;
                        })()}
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-xs text-slate-700">
                        <div>NIS: {st.nis}</div>
                        <div className="text-slate-500">NISN: {st.nisn}</div>
                      </td>
                      <td className="px-3 py-3 text-center font-medium text-slate-700">
                        {st.gender}
                      </td>
                      <td className="px-3 py-3">
                        {allowed ? (
                          <button
                            type="button"
                            disabled={busyPublishId === st.id}
                            onClick={async () => {
                              setBusyPublishId(st.id);
                              try {
                                await onUpdateStudent(st.id, { isPublished: !st.isPublished });
                              } finally {
                                setBusyPublishId(null);
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                              st.isPublished
                                ? 'text-emerald-700 hover:text-emerald-900'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            {st.isPublished ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                {busyPublishId === st.id ? 'Memproses...' : 'Aktif di Portal'}
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                {busyPublishId === st.id ? 'Memproses...' : 'Draf (Privat)'}
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {st.isPublished ? 'Aktif' : 'Draf'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {allowed ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenStudentReport(st.id)}
                              className="px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-50 rounded-md transition-colors"
                            >
                              Rapor
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(st)}
                              aria-label={`Edit ${st.fullName}`}
                              className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-md transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === st.id ? (
                              <button
                                type="button"
                                disabled={deletingId === st.id}
                                onClick={async () => {
                                  setDeletingId(st.id);
                                  try {
                                    await onDeleteStudent(st.id);
                                    setConfirmDeleteId(null);
                                  } finally {
                                    setDeletingId(null);
                                  }
                                }}
                                className="px-2 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-60"
                              >
                                {deletingId === st.id ? 'Menghapus...' : 'Hapus?'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(st.id)}
                                aria-label={`Hapus ${st.fullName}`}
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Lihat Saja</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Student Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">
                {editingStudent ? 'Edit Biodata Murid' : 'Tambah Murid Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitForm} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                  {errorMsg}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIS</label>
                  <input
                    type="text"
                    required
                    value={form.nis}
                    onChange={(e) => setForm({ ...form, nis: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NISN</label>
                  <input
                    type="text"
                    required
                    value={form.nisn}
                    onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Agama</label>
                  <input
                    type="text"
                    value={form.religion}
                    onChange={(e) => setForm({ ...form, religion: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tempat Lahir
                  </label>
                  <input
                    type="text"
                    value={form.birthPlace}
                    onChange={(e) => setForm({ ...form, birthPlace: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Lahir
                  </label>
                  <input
                    type="date"
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
                  <select
                    value={form.classId}
                    onChange={(e) => {
                      const cid = Number(e.target.value);
                      const cls = classes.find((c) => c.id === cid);
                      setForm({ ...form, classId: cid, className: cls?.name ?? 'X' });
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  >
                    {manageableClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        Kelas {cls.name}
                        {cls.major ? ` — ${cls.major}` : ''} ({cls.phase})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Orang Tua / Wali
                  </label>
                  <input
                    type="text"
                    value={form.parentName}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat</label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                      className="rounded border-slate-300 text-blue-800"
                    />
                    Publikasikan di Portal Murid Online (akses via NISN)
                  </label>
                </div>
              </div>
              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">Impor Massal dari Excel / CSV</h2>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleImportSubmit} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Salin baris dari Excel / Google Sheets (dipisahkan Tab atau Koma) dengan kolom Kelas berisi salah satu dari: {manageableClasses.map((c) => c.name).join(', ')}.
                <br />
                <span className="font-mono text-slate-800">
                  NIS, NISN, Nama Lengkap, L/P, Tempat Lahir, YYYY-MM-DD, Agama, Kelas, Nama Orang Tua, Alamat
                </span>
              </p>
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                  {errorMsg}
                </div>
              )}
              <textarea
                rows={7}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'26271007, 0094128807, Gilang Ramadhan, L, Jakarta, 2010-04-11, Islam, XI, Agus Setiawan, Jl. Mawar No. 3'}
                className="w-full p-3 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
                >
                  {submitting ? 'Mengimpor...' : 'Impor Murid'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
