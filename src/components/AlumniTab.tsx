import React, { useMemo, useState } from 'react';
import {
  Download,
  GraduationCap,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Alumni, SchoolClass, SchoolSettings } from '../types/rapor';

interface AlumniTabProps {
  alumni: Alumni[];
  classes: SchoolClass[];
  schoolSettings: SchoolSettings;
  onCreateAlumni: (data: Partial<Alumni>) => Promise<void>;
  onUpdateAlumni: (id: number, data: Partial<Alumni>) => Promise<void>;
  onDeleteAlumni: (id: number) => Promise<void>;
  onRestoreAlumniToStudent: (alumniId: number, targetClassId: number) => Promise<void>;
  onOpenPromotionModal?: () => void;
}

const EMPTY_FORM: Partial<Alumni> = {
  nis: '',
  nisn: '',
  fullName: '',
  gender: 'L',
  birthPlace: '',
  birthDate: '',
  religion: 'Islam',
  lastClassName: '',
  majorName: '',
  graduationYear: '',
  graduationStatus: 'Lulus',
  parentName: '',
  address: '',
  phone: '',
  notes: '',
};

function escapeCsvCell(value: string): string {
  const safe = String(value ?? '').replace(/"/g, '""');
  return `"${safe}"`;
}

export const AlumniTab: React.FC<AlumniTabProps> = ({
  alumni,
  classes,
  schoolSettings,
  onCreateAlumni,
  onUpdateAlumni,
  onDeleteAlumni,
  onRestoreAlumniToStudent,
  onOpenPromotionModal,
}) => {
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingAlum, setEditingAlum] = useState<Alumni | null>(null);
  const [form, setForm] = useState<Partial<Alumni>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [restoreTargetAlum, setRestoreTargetAlum] = useState<Alumni | null>(null);
  const [restoreClassId, setRestoreClassId] = useState<number>(classes[0]?.id ?? 0);
  const [restoring, setRestoring] = useState(false);

  const graduationYears = useMemo(() => {
    const set = new Set<string>();
    for (const a of alumni) {
      if (a.graduationYear.trim()) set.add(a.graduationYear.trim());
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a, 'id'));
  }, [alumni]);

  const filteredAlumni = useMemo(() => {
    const q = search.trim().toLowerCase();
    return alumni.filter((a) => {
      if (yearFilter !== 'all' && a.graduationYear.trim() !== yearFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.nis.toLowerCase().includes(q) ||
        a.nisn.toLowerCase().includes(q) ||
        a.lastClassName.toLowerCase().includes(q) ||
        a.majorName.toLowerCase().includes(q) ||
        a.notes.toLowerCase().includes(q)
      );
    });
  }, [alumni, search, yearFilter]);

  const openNewModal = () => {
    setEditingAlum(null);
    setForm({
      ...EMPTY_FORM,
      graduationYear: schoolSettings.academicYear || '',
      lastClassName: 'XII',
    });
    setErrorMsg(null);
    setShowFormModal(true);
  };

  const openEditModal = (alum: Alumni) => {
    setEditingAlum(alum);
    setForm({
      nis: alum.nis,
      nisn: alum.nisn,
      fullName: alum.fullName,
      gender: alum.gender,
      birthPlace: alum.birthPlace,
      birthDate: alum.birthDate,
      religion: alum.religion,
      lastClassName: alum.lastClassName,
      majorName: alum.majorName,
      graduationYear: alum.graduationYear,
      graduationStatus: alum.graduationStatus,
      parentName: alum.parentName,
      address: alum.address,
      phone: alum.phone,
      notes: alum.notes,
    });
    setErrorMsg(null);
    setShowFormModal(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName?.trim()) {
      setErrorMsg('Nama lengkap alumni wajib diisi.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingAlum) {
        await onUpdateAlumni(editingAlum.id, form);
      } else {
        await onCreateAlumni(form);
      }
      setShowFormModal(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data alumni.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await onDeleteAlumni(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreTargetAlum || !restoreClassId) return;
    setRestoring(true);
    try {
      await onRestoreAlumniToStudent(restoreTargetAlum.id, restoreClassId);
      setRestoreTargetAlum(null);
    } finally {
      setRestoring(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'No',
      'Nama Lengkap',
      'NIS',
      'NISN',
      'L/P',
      'Tempat Lahir',
      'Tanggal Lahir',
      'Agama',
      'Kelas Terakhir',
      'Konsentrasi Keahlian',
      'Tahun Lulus',
      'Status Kelulusan',
      'Nama Orang Tua',
      'Alamat',
      'No. HP / WhatsApp',
      'Keterangan (Kuliah/Kerja/Wirausaha)',
    ];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...filteredAlumni.map((a, idx) =>
        [
          String(idx + 1),
          a.fullName,
          a.nis,
          a.nisn,
          a.gender,
          a.birthPlace,
          a.birthDate,
          a.religion,
          a.lastClassName,
          a.majorName,
          a.graduationYear,
          a.graduationStatus,
          a.parentName,
          a.address,
          a.phone,
          a.notes,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const yearSlug =
      yearFilter === 'all' ? 'Semua_Tahun' : yearFilter.replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `Data_Alumni_${yearSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Data Alumni</h1>
          <p className="text-sm text-slate-600 mt-1">
            Daftar murid yang telah lulus dari kelas akhir otomatis tercatat di sini untuk arsip alumni, pelacakan lulusan, dan ekspor Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenPromotionModal && (
            <button
              type="button"
              onClick={onOpenPromotionModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Kelulusan / Kenaikan Kelas
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredAlumni.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV (Excel)
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Alumni
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIS/NISN, kelas, jurusan..."
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setYearFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              yearFilter === 'all'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua Angkatan ({alumni.length})
          </button>
          {graduationYears.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setYearFilter(yr)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                yearFilter === yr
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lulus {yr} ({alumni.filter((a) => a.graduationYear.trim() === yr).length})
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
                <th className="px-3 py-3">Kelas Terakhir</th>
                <th className="px-3 py-3">NIS / NISN</th>
                <th className="px-3 py-3">Tahun Lulus</th>
                <th className="px-3 py-3">Kontak &amp; Catatan</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAlumni.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    {alumni.length === 0
                      ? 'Belum ada data alumni. Murid kelas akhir yang diluluskan melalui Kenaikan Kelas Otomatis akan otomatis masuk ke sini.'
                      : 'Tidak ada data alumni yang cocok dengan filter.'}
                  </td>
                </tr>
              ) : (
                filteredAlumni.map((alum) => (
                  <tr key={alum.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-950">{alum.fullName}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {alum.gender === 'P' ? 'Perempuan' : 'Laki-laki'}
                        {alum.birthPlace || alum.birthDate
                          ? ` · ${alum.birthPlace || '-'}, ${alum.birthDate || '-'}`
                          : ''}
                        {alum.parentName ? ` · Ortu: ${alum.parentName}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div className="font-semibold text-slate-900">
                        {alum.lastClassName || '-'}
                      </div>
                      {alum.majorName && (
                        <div className="text-[11px] text-slate-500 mt-0.5">{alum.majorName}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-xs text-slate-700">
                      <div>NIS: {alum.nis || '-'}</div>
                      <div className="text-slate-500">NISN: {alum.nisn || '-'}</div>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div className="font-mono font-semibold text-slate-900">
                        {alum.graduationYear || '-'}
                      </div>
                      <div className="text-[11px] font-medium text-emerald-700 mt-0.5">
                        {alum.graduationStatus || 'Lulus'}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-700 max-w-xs">
                      {alum.phone && <div className="font-mono">{alum.phone}</div>}
                      {alum.notes ? (
                        <div className="text-slate-600 line-clamp-2">{alum.notes}</div>
                      ) : !alum.phone ? (
                        <span className="text-slate-400 italic">Belum diisi</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {classes.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setRestoreTargetAlum(alum);
                              setRestoreClassId(classes[0]?.id ?? 0);
                            }}
                            title="Kembalikan ke daftar siswa aktif"
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50 rounded-md"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Aktifkan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(alum)}
                          aria-label={`Edit ${alum.fullName}`}
                          className="p-1.5 text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-md"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === alum.id ? (
                          <button
                            type="button"
                            disabled={deletingId === alum.id}
                            onClick={() => handleDelete(alum.id)}
                            className="px-2 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-60"
                          >
                            {deletingId === alum.id ? '...' : 'Hapus?'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(alum.id)}
                            aria-label={`Hapus ${alum.fullName}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Alumni Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h2 className="text-lg font-bold text-slate-950">
                {editingAlum ? 'Edit Data Alumni' : 'Tambah Data Alumni'}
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
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap Alumni
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName ?? ''}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIS</label>
                  <input
                    type="text"
                    value={form.nis ?? ''}
                    onChange={(e) => setForm({ ...form, nis: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NISN</label>
                  <input
                    type="text"
                    value={form.nisn ?? ''}
                    onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kelas Terakhir
                  </label>
                  <input
                    type="text"
                    value={form.lastClassName ?? ''}
                    onChange={(e) => setForm({ ...form, lastClassName: e.target.value })}
                    placeholder="Contoh: XII TKJ 1"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Konsentrasi Keahlian / Jurusan
                  </label>
                  <input
                    type="text"
                    value={form.majorName ?? ''}
                    onChange={(e) => setForm({ ...form, majorName: e.target.value })}
                    placeholder="Contoh: Teknik Komputer dan Jaringan"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tahun Lulus / Tahun Pelajaran
                  </label>
                  <input
                    type="text"
                    value={form.graduationYear ?? ''}
                    onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                    placeholder="Contoh: 2025/2026"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status Kelulusan
                  </label>
                  <input
                    type="text"
                    value={form.graduationStatus ?? 'Lulus'}
                    onChange={(e) => setForm({ ...form, graduationStatus: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={form.gender ?? 'L'}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No. HP / WhatsApp Alumni
                  </label>
                  <input
                    type="text"
                    value={form.phone ?? ''}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="Contoh: 0812..."
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tempat Lahir
                  </label>
                  <input
                    type="text"
                    value={form.birthPlace ?? ''}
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
                    value={form.birthDate ?? ''}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Orang Tua / Wali
                  </label>
                  <input
                    type="text"
                    value={form.parentName ?? ''}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat</label>
                  <input
                    type="text"
                    value={form.address ?? ''}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Catatan / Status Lanjutan (Kuliah, Bekerja, Wirausaha)
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes ?? ''}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Contoh: Bekerja di PT ... / Kuliah di ..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data Alumni'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restore Alumni back to Active Student Modal */}
      {restoreTargetAlum && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-950">
                  Kembalikan ke Daftar Siswa Aktif
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Pilih kelas tujuan untuk mengembalikan{' '}
                  <strong>{restoreTargetAlum.fullName}</strong> dari Data Alumni ke daftar Data Murid aktif.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestoreTargetAlum(null)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRestore} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kelas Tujuan Aktif
                </label>
                <select
                  value={restoreClassId}
                  onChange={(e) => setRestoreClassId(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} ({cls.phase})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setRestoreTargetAlum(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={restoring || !restoreClassId}
                  className="px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 disabled:opacity-50 rounded-lg"
                >
                  {restoring ? 'Mengembalikan...' : 'Kembalikan ke Kelas Aktif'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
