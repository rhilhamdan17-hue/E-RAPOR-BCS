import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  ClipboardCheck,
  Download,
  FileCheck2,
  LogIn,
  Printer,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PublicReportData } from '../types/rapor';
import { RaporDocumentView } from './RaporDocumentView';
import { exportRaporToPdf, printOrFallbackPdf } from '../utils/pdfExport';
import { useActionFeedback } from '../context/ActionFeedbackContext';

export type PortalRoleMode = 'admin' | 'wali' | 'mapel' | 'eskul';

interface AuthPortalProps {
  onGoogleLogin: (portalRole: PortalRoleMode) => Promise<void>;
  authLoading: boolean;
  authError: string | null;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  onGoogleLogin,
  authLoading,
  authError,
}) => {
  const { runWithFeedback } = useActionFeedback();
  const [nisn, setNisn] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [publicReport, setPublicReport] = useState<PublicReportData | null>(null);
  const [pendingPortal, setPendingPortal] = useState<PortalRoleMode | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  const handlePortalSignIn = async (role: PortalRoleMode) => {
    setPendingPortal(role);
    try {
      await onGoogleLogin(role);
    } finally {
      setPendingPortal(null);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupLoading(true);
    try {
      const report = await runWithFeedback(
        'Mencari rapor peserta didik...',
        (r) => `Rapor ${r.student.fullName} berhasil ditemukan.`,
        async () => {
          const res = await fetch('/api/public/rapor-lookup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nisn: nisn.trim() }),
          });
          const rawText = await res.text();
          let data: Record<string, unknown> = {};
          try {
            data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
          } catch {
            throw new Error('Server sedang bermasalah. Coba beberapa saat lagi.');
          }
          if (!res.ok) {
            throw new Error(
              typeof data.error === 'string' ? data.error : 'Rapor tidak ditemukan.'
            );
          }
          return data as unknown as PublicReportData;
        }
      );
      setPublicReport(report);
    } catch (err: unknown) {
      setLookupError(
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke server. Coba beberapa saat lagi.'
      );
    } finally {
      setLookupLoading(false);
    }
  };

  if (publicReport) {
    const handleSavePublicPdf = async () => {
      setExportingPdf(true);
      setPrintNotice(null);
      try {
        const fileName = await runWithFeedback(
          'Membuat file PDF Rapor A4...',
          (fn) => `File PDF "${fn}" berhasil diunduh.`,
          () => exportRaporToPdf(publicReport)
        );
        setPrintNotice(`File PDF "${fileName}" berhasil diunduh.`);
      } catch {
        setPrintNotice('Gagal mengunduh PDF.');
      } finally {
        setExportingPdf(false);
      }
    };

    const handlePrintPublic = async () => {
      setExportingPdf(true);
      setPrintNotice(null);
      try {
        const res = await runWithFeedback(
          'Menyiapkan cetakan Rapor A4...',
          (r) =>
            r.mode === 'pdf'
              ? `File PDF "${r.fileName}" otomatis diunduh untuk dicetak.`
              : 'Dialog cetak rapor berhasil dibuka.',
          () => printOrFallbackPdf(() => exportRaporToPdf(publicReport))
        );
        if (res.mode === 'pdf') {
          setPrintNotice(
            `Dialog cetak dibatasi oleh pratinjau — file PDF "${res.fileName}" otomatis diunduh.`
          );
        }
      } catch {
        setPrintNotice('Gagal mencetak atau mengunduh PDF.');
      } finally {
        setExportingPdf(false);
      }
    };

    return (
      <div className="min-h-screen bg-slate-100 py-6 px-4 sm:px-8">
        <div className="no-print mx-auto max-w-[840px] mb-5 bg-white border border-slate-200 rounded-xl px-5 py-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPublicReport(null);
                  setPrintNotice(null);
                }}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali
              </button>
              <span className="text-sm text-slate-500">
                {publicReport.student.fullName} · NISN {publicReport.student.nisn}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handleSavePublicPdf}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                {exportingPdf ? 'Memproses...' : 'Simpan PDF (A4)'}
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handlePrintPublic}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4" />
                Cetak
              </button>
            </div>
          </div>

          {printNotice && (
            <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
              {printNotice}
            </div>
          )}
        </div>

        <RaporDocumentView
          schoolSettings={publicReport.schoolSettings}
          student={publicReport.student}
          subjects={publicReport.subjects}
          grades={publicReport.grades}
          extracurriculars={publicReport.extracurriculars}
          kokurikulerActivities={publicReport.kokurikulerActivities}
          kokurikulerEntries={publicReport.kokurikulerEntries}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
          E-Rapor Digital
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#portal-akses" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
            Pilih Portal
          </a>
          <a href="#fitur" className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
            Fitur Utama
          </a>
        </nav>
        <button
          type="button"
          onClick={() => handlePortalSignIn('admin')}
          disabled={authLoading}
          className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {authLoading && pendingPortal === 'admin' ? 'Memproses...' : 'Masuk Admin'}
        </button>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 lg:px-10 py-10 lg:py-14 space-y-10">
        {/* Hero Intro */}
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold tracking-wide text-blue-800">
            Kurikulum Merdeka · Pengelolaan Nilai &amp; Leger Kelas
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 leading-[1.15] [text-wrap:balance]">
            Pilih portal sesuai tugas Anda: Admin, Wali Kelas, Guru Mapel, Pembina Eskul, atau Cek Rapor Murid.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Satu akun Google dapat merangkap beberapa tugas sekaligus dan berpindah mode portal langsung di dalam aplikasi.
          </p>
        </div>

        {authError && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
            {authError}
          </div>
        )}

        {/* 5 Side-by-Side Portals */}
        <section
          id="portal-akses"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 items-stretch"
        >
          {/* 1. Portal Admin */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-800">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Pengelola Sekolah</span>
              </div>
              <h2 className="text-lg font-bold text-slate-950">Portal Admin</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Kelola profil sekolah, mapel, pembagian guru mapel, wali kelas, pembina eskul, serta backup dan restore data.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={() => handlePortalSignIn('admin')}
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                {authLoading && pendingPortal === 'admin'
                  ? 'Menghubungkan...'
                  : 'Masuk Admin'}
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                Untuk operator / kepala sekolah
              </p>
            </div>
          </div>

          {/* 2. Portal Wali Kelas */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <UserCheck className="w-4 h-4 text-blue-800 shrink-0" />
                <span>Pengampu Kelas</span>
              </div>
              <h2 className="text-lg font-bold text-slate-950">Portal Wali Kelas</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Kelola biodata murid, absensi, catatan wali kelas, leger nilai, sampul rapor, dan cetak rapor A4.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={() => handlePortalSignIn('wali')}
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                {authLoading && pendingPortal === 'wali'
                  ? 'Menghubungkan...'
                  : 'Masuk Wali Kelas'}
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                Kelas X, XI, atau XII sesuai tugas
              </p>
            </div>
          </div>

          {/* 3. Portal Guru Mapel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <ClipboardCheck className="w-4 h-4 text-blue-800 shrink-0" />
                <span>Pengajar Mapel</span>
              </div>
              <h2 className="text-lg font-bold text-slate-950">Portal Guru Mapel</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Input Capaian &amp; Tujuan Pembelajaran (CP &amp; TP) serta isi nilai akhir rapor lintas tingkatan kelas.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={() => handlePortalSignIn('mapel')}
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                {authLoading && pendingPortal === 'mapel'
                  ? 'Menghubungkan...'
                  : 'Masuk Guru Mapel'}
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                Akses mapel &amp; kelas yang diampu
              </p>
            </div>
          </div>

          {/* 4. Portal Pembina Eskul */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Award className="w-4 h-4 text-blue-800 shrink-0" />
                <span>Pembina Kegiatan</span>
              </div>
              <h2 className="text-lg font-bold text-slate-950">Portal Pembina Eskul</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pilih peserta ekstrakurikuler dari kelas X, XI, dan XII lalu isi predikat dan deskripsi keaktifan murid.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={() => handlePortalSignIn('eskul')}
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                {authLoading && pendingPortal === 'eskul'
                  ? 'Menghubungkan...'
                  : 'Masuk Pembina Eskul'}
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                Khusus bidang eskul yang dibina
              </p>
            </div>
          </div>

          {/* 5. Portal Cek Rapor Murid (NISN Only) */}
          <div
            id="cek-rapor"
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4 sm:col-span-2 lg:col-span-1"
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Search className="w-4 h-4 text-blue-800 shrink-0" />
                <span>Murid &amp; Orang Tua</span>
              </div>
              <h2 className="text-lg font-bold text-slate-950">Portal Murid (NISN)</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Masukkan nomor NISN peserta didik untuk melihat dan mencetak rapor yang telah dipublikasikan.
              </p>
            </div>

            <form onSubmit={handleLookup} className="space-y-3 pt-1">
              <div>
                <label htmlFor="portal-nisn" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor NISN
                </label>
                <input
                  id="portal-nisn"
                  type="text"
                  value={nisn}
                  onChange={(e) => setNisn(e.target.value)}
                  placeholder="Contoh: 0094128801"
                  required
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                />
              </div>

              {lookupError && (
                <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                  {lookupError}
                </div>
              )}

              <button
                type="submit"
                disabled={lookupLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors disabled:opacity-60"
              >
                <Search className="w-4 h-4 shrink-0" />
                {lookupLoading ? 'Mencari Rapor...' : 'Lihat Rapor Murid'}
              </button>
            </form>
          </div>
        </section>

        {/* Feature Breakdown (Unboxed editorial dividers) */}
        <div id="fitur" className="pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <BookOpen className="w-4 h-4 text-blue-800 shrink-0" />
              <span>Nilai Akhir &amp; Deskripsi CP/TP</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Isi satu Nilai Akhir Rapor dan sistem menyusun deskripsi capaian otomatis dari CP dan TP sesuai rentang predikat.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <FileCheck2 className="w-4 h-4 text-blue-800 shrink-0" />
              <span>Leger, Ekstrakurikuler &amp; Excel</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Pembina Eskul menginput nilai eskul secara terpisah tanpa menimpa kegiatan lain, sementara Wali Kelas memantau leger &amp; ekspor CSV.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <Printer className="w-4 h-4 text-blue-800 shrink-0" />
              <span>Cetak Sampul, Rapor A4 &amp; Portal NISN</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Cetak sampul resmi, lembar rapor A4 siap simpan PDF, serta portal cek nilai murid cukup memakai nomor NISN.
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 lg:px-10 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
        <span>E-Rapor Digital · Kurikulum Merdeka</span>
        <span>Database PostgreSQL &amp; Autentikasi Google</span>
      </footer>
    </div>
  );
};
