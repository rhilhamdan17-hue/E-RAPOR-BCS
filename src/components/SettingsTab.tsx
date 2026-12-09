import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Save } from 'lucide-react';
import { SchoolSettings, normalizeSafeImageUrl } from '../types/rapor';

interface SettingsTabProps {
  schoolSettings: SchoolSettings;
  onSaveSettings: (data: Partial<SchoolSettings>) => Promise<void>;
  onOpenBackup?: () => void;
}

const DriveImagePreview: React.FC<{ url?: string; label: string }> = ({ url, label }) => {
  const safeUrl = normalizeSafeImageUrl(url);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [safeUrl]);

  if (!url || !url.trim()) {
    return (
      <div className="mt-2 h-20 rounded-lg border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-[11px] text-slate-400">
        Belum ada link {label}
      </div>
    );
  }

  if (!safeUrl) {
    return (
      <div className="mt-2 p-2.5 rounded-lg border border-red-200 bg-red-50 text-[11px] text-red-700">
        Link tidak valid. Gunakan tautan lengkap yang diawali https://
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="mt-2 p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-[11px] text-amber-800">
        Gambar belum dapat dimuat. Pastikan akses file di Google Drive sudah disetel ke &ldquo;Siapa saja yang memiliki link&rdquo;.
      </div>
    );
  }

  return (
    <div className="mt-2 p-2 rounded-lg border border-slate-200 bg-slate-50 flex items-center gap-3">
      <img
        src={safeUrl}
        alt={`Pratinjau ${label}`}
        onError={() => setHasError(true)}
        referrerPolicy="no-referrer"
        className="h-14 w-24 object-contain bg-white rounded border border-slate-200 p-1 shrink-0"
      />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold text-emerald-700">Link valid &amp; siap cetak</p>
        <p className="text-[10px] text-slate-500 truncate">{safeUrl}</p>
      </div>
    </div>
  );
};

export const SettingsTab: React.FC<SettingsTabProps> = ({
  schoolSettings,
  onSaveSettings,
  onOpenBackup,
}) => {
  const [form, setForm] = useState(schoolSettings);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setForm(schoolSettings);
  }, [schoolSettings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveSettings(form);
      setFeedback({
        type: 'ok',
        text: 'Identitas sekolah, logo, tanda tangan digital, dan pengaturan rapor berhasil diperbarui.',
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Profil Sekolah &amp; Pengaturan Rapor
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Informasi ini tampil pada kop surat, sampul rapor, dan blok tanda tangan halaman cetak rapor resmi.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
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

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <h2 className="text-sm font-bold text-slate-950 pb-2 border-b border-slate-100">
              Identitas Satuan Pendidikan
            </h2>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah</label>
            <input
              type="text"
              required
              value={form.schoolName}
              onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">NPSN</label>
            <input
              type="text"
              value={form.npsn}
              onChange={(e) => setForm({ ...form, npsn: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Alamat Sekolah
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="sm:col-span-2">
            <h2 className="text-sm font-bold text-slate-950 pb-2 border-b border-slate-100">
              Periode Akademik Aktif (Tahun Pelajaran &amp; Semester)
            </h2>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tahun Pelajaran
            </label>
            <input
              type="text"
              required
              list="academic-year-suggestions"
              value={form.academicYear}
              onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
              placeholder="Contoh: 2026/2027"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
            <datalist id="academic-year-suggestions">
              <option value="2025/2026" />
              <option value="2026/2027" />
              <option value="2027/2028" />
              <option value="2028/2029" />
              <option value="2029/2030" />
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Semester Aktif yang Sedang Diisi
            </label>
            <select
              value={form.semester}
              onChange={(e) => setForm({ ...form, semester: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Nama kelas dan fase diatur per rombel di menu <strong>Data Kelas</strong>. Simpan arsip cadangan semester sebelum berganti Tahun Pelajaran atau Semester baru.
            </span>
            {onOpenBackup && (
              <button
                type="button"
                onClick={onOpenBackup}
                className="font-semibold text-blue-800 hover:underline whitespace-nowrap"
              >
                Buka Backup Per Semester →
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="sm:col-span-2">
            <h2 className="text-sm font-bold text-slate-950 pb-2 border-b border-slate-100">
              Pejabat Penandatangan &amp; Tanggal Rapor
            </h2>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Kepala Sekolah
            </label>
            <input
              type="text"
              value={form.principalName}
              onChange={(e) => setForm({ ...form, principalName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              NUPTK Kepala Sekolah
            </label>
            <input
              type="text"
              value={form.principalNip}
              onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Wali Kelas (Default)
            </label>
            <input
              type="text"
              value={form.homeroomTeacherName}
              onChange={(e) => setForm({ ...form, homeroomTeacherName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              NUPTK Wali Kelas (Default)
            </label>
            <input
              type="text"
              value={form.homeroomTeacherNip}
              onChange={(e) => setForm({ ...form, homeroomTeacherNip: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kota Penerbitan
            </label>
            <input
              type="text"
              value={form.reportCity}
              onChange={(e) => setForm({ ...form, reportCity: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tanggal Rapor Nilai (Semester)
            </label>
            <input
              type="text"
              value={form.reportDate}
              onChange={(e) => setForm({ ...form, reportDate: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tanggal Tanda Tangan Sampul Rapor
            </label>
            <input
              type="text"
              value={form.coverSignDate ?? ''}
              onChange={(e) => setForm({ ...form, coverSignDate: e.target.value })}
              placeholder={`Contoh: 14 Juli 2026 (kosongkan jika sama dengan ${form.reportDate || 'Tanggal Rapor'})`}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Khusus untuk halaman Identitas Sekolah &amp; Keterangan Diri Peserta Didik (Sampul Rapor). Kota, Nama Kepala Sekolah, NUPTK, dan gambar TTD otomatis mengikuti pengaturan utama di atas.
            </p>
          </div>
        </div>

        {/* Logo Sekolah & Tanda Tangan Digital via Link Google Drive */}
        <div className="space-y-4 pt-2">
          <div className="border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-blue-800" />
              <h2 className="text-sm font-bold text-slate-950">
                Logo Sekolah &amp; Tanda Tangan Digital (Link Google Drive)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Tempel tautan berbagi Google Drive (contoh: https://drive.google.com/file/d/.../view). Pastikan izin file di Google Drive disetel ke{' '}
              <span className="font-semibold text-slate-700">Siapa saja yang memiliki link</span>. Tanda tangan masing-masing Wali Kelas juga dapat diisi pada menu Guru &amp; Penugasan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Link Logo Sekolah (Drive)
              </label>
              <input
                type="url"
                value={form.schoolLogoUrl ?? ''}
                onChange={(e) => setForm({ ...form, schoolLogoUrl: e.target.value })}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
              <DriveImagePreview url={form.schoolLogoUrl} label="Logo Sekolah" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Link TTD Kepala Sekolah (Drive)
              </label>
              <input
                type="url"
                value={form.principalSignatureUrl ?? ''}
                onChange={(e) => setForm({ ...form, principalSignatureUrl: e.target.value })}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
              <DriveImagePreview url={form.principalSignatureUrl} label="TTD Kepala Sekolah" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Link TTD Wali Kelas Default (Drive)
              </label>
              <input
                type="url"
                value={form.homeroomSignatureUrl ?? ''}
                onChange={(e) => setForm({ ...form, homeroomSignatureUrl: e.target.value })}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
              <DriveImagePreview url={form.homeroomSignatureUrl} label="TTD Wali Kelas" />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200">
          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.portalEnabled}
              onChange={(e) => setForm({ ...form, portalEnabled: e.target.checked })}
              className="rounded border-slate-300 text-blue-800"
            />
            Aktifkan Portal Cek Rapor Murid Online (untuk rapor yang berstatus terpublikasi)
          </label>
        </div>
      </div>
    </form>
  );
};
