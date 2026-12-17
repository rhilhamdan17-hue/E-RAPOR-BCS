import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileCheck2,
  Printer,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  DEFAULT_LOGIN_SLIDES,
  LoginSlideItem,
  PublicReportData,
  normalizeSafeImageUrl,
  parseLoginSlidesJson,
} from '../types/rapor';
import { RaporDocumentView } from './RaporDocumentView';
import { exportRaporToPdf, printOrFallbackPdf } from '../utils/pdfExport';
import { useActionFeedback } from '../context/ActionFeedbackContext';

export type PortalRoleMode = 'admin' | 'wali' | 'mapel' | 'eskul';

interface AuthPortalProps {
  onGoogleLogin: (portalRole: PortalRoleMode) => Promise<void>;
  authLoading: boolean;
  authError: string | null;
}

interface PublicLoginConfig {
  schoolName: string;
  schoolLogoUrl: string;
  loginSlidesJson: string;
  portalEnabled: boolean;
}

const PORTAL_STORAGE_KEY = 'erapor_preferred_portal';

const PORTAL_ROLES: {
  id: PortalRoleMode;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'admin',
    label: 'Admin',
    subtitle: 'Operator sekolah',
    icon: ShieldCheck,
  },
  {
    id: 'wali',
    label: 'Wali Kelas',
    subtitle: 'Leger & cetak rapor',
    icon: UserCheck,
  },
  {
    id: 'mapel',
    label: 'Guru Mapel',
    subtitle: 'Nilai & CP/TP',
    icon: ClipboardCheck,
  },
  {
    id: 'eskul',
    label: 'Pembina Eskul',
    subtitle: 'Eskul & kokurikuler',
    icon: Award,
  },
];

function getInitialRememberedPortal(): { role: PortalRoleMode; remember: boolean } {
  try {
    const saved = window.localStorage.getItem(PORTAL_STORAGE_KEY);
    if (saved === 'admin' || saved === 'wali' || saved === 'mapel' || saved === 'eskul') {
      return { role: saved, remember: true };
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return { role: 'admin', remember: true };
}

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

/**
 * Built-in crisp preview cards rendered inside the cobalt-blue showcase when a slide
 * does not have a custom Google Drive image URL set by Admin.
 */
const DefaultSlidePreviewCard: React.FC<{ slideIndex: number }> = ({ slideIndex }) => {
  const variant = slideIndex % 3;

  if (variant === 1) {
    return (
      <div className="relative w-full max-w-[300px] mx-auto py-2 select-none">
        <div className="bg-white rounded-2xl p-4 shadow-[0_24px_48px_-12px_rgba(9,20,66,0.45)] text-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div>
              <p className="text-[10px] font-medium text-slate-400">Penilaian Kokurikuler</p>
              <p className="text-sm font-bold text-slate-900 tabular-nums">3 Bentuk Kegiatan</p>
            </div>
            <span className="w-7 h-7 rounded-lg bg-blue-50 text-[#1946f5] inline-flex items-center justify-center">
              <Award className="w-4 h-4" />
            </span>
          </div>
          <div className="space-y-2 pt-3 text-[11px]">
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="font-semibold text-slate-700 truncate">Kolaboratif Lintas Ilmu</span>
              <span className="font-mono font-bold text-emerald-600 shrink-0">Sangat Baik</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="font-semibold text-slate-700 truncate">Gerakan 7KAIH</span>
              <span className="font-mono font-bold text-blue-700 shrink-0">Baik</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="font-semibold text-slate-700 truncate">Budaya Sekolah</span>
              <span className="font-mono font-bold text-slate-600 shrink-0">Terpilih</span>
            </div>
          </div>
        </div>

        {/* Floating badge card */}
        <div className="hidden sm:flex items-center gap-2.5 bg-white rounded-xl px-3.5 py-2.5 shadow-[0_18px_36px_-10px_rgba(9,20,66,0.4)] text-slate-900 absolute -right-6 bottom-6 border border-slate-100">
          <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 inline-flex items-center justify-center shrink-0">
            <Check className="w-3.5 h-3.5" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-slate-900">1 Pilihan Cetak</p>
            <p className="text-[10px] text-slate-500">Otomatis per kelas</p>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 2) {
    return (
      <div className="relative w-full max-w-[300px] mx-auto py-2 select-none">
        <div className="bg-white rounded-2xl p-4 shadow-[0_24px_48px_-12px_rgba(9,20,66,0.45)] text-slate-900">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <p className="text-[10px] text-slate-400">Leger &amp; Rapor Resmi</p>
              <p className="text-sm font-bold text-slate-900">Dokumen Rapor A4</p>
            </div>
            <FileCheck2 className="w-5 h-5 text-[#1946f5]" />
          </div>
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] py-1.5 border-b border-slate-100">
              <span className="text-slate-600">Matematika</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">88,00</span>
            </div>
            <div className="flex items-center justify-between text-[11px] py-1.5 border-b border-slate-100">
              <span className="text-slate-600">Bahasa Indonesia</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">91,00</span>
            </div>
            <div className="flex items-center justify-between text-[11px] py-1.5">
              <span className="text-slate-600">Rata-rata Kelas</span>
              <span className="font-mono font-bold text-[#1946f5] tabular-nums">89,50</span>
            </div>
          </div>
        </div>

        <div className="hidden sm:block bg-white rounded-xl px-3.5 py-2.5 shadow-[0_18px_36px_-10px_rgba(9,20,66,0.4)] text-slate-900 absolute -left-6 bottom-5 border border-slate-100">
          <p className="text-[10px] text-slate-400">Akses Orang Tua</p>
          <p className="text-xs font-bold text-slate-900 font-mono">Cek NISN Online</p>
        </div>
      </div>
    );
  }

  // Slide 0: Inspired directly by the analytics + floating popup card in the reference UI
  return (
    <div className="relative w-full max-w-[305px] mx-auto py-2 select-none">
      <div className="bg-white rounded-2xl p-4 shadow-[0_24px_48px_-12px_rgba(9,20,66,0.45)] text-slate-900">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] text-slate-400">Rata-rata Nilai</p>
            <p className="text-[17px] font-bold text-slate-900 tabular-nums">87,45</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-400">Ketuntasan</p>
            <p className="text-[17px] font-bold text-slate-900 tabular-nums">98,5%</p>
          </div>
        </div>

        {/* Crisp mini SVG trend chart */}
        <div className="mt-3 mb-2">
          <svg viewBox="0 0 240 62" className="w-full h-14 overflow-visible" aria-hidden="true">
            <path
              d="M6 48 Q 36 28, 62 38 T 118 22 T 174 34 T 234 14"
              fill="none"
              stroke="#1946f5"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="118" cy="22" r="4" fill="#ffffff" stroke="#1946f5" strokeWidth="2.5" />
          </svg>
          <div className="flex justify-between text-[9px] text-slate-400 px-1">
            <span>Kelas X</span>
            <span>Kelas XI</span>
            <span>Kelas XII</span>
            <span>Ijazah</span>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700">Leger Semester</span>
            <span className="font-mono font-semibold text-emerald-600 tabular-nums">+100%</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700">Rapor Terpublikasi</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">Siap Cetak</span>
          </div>
        </div>
      </div>

      {/* Floating top-right mini popup */}
      <div className="hidden sm:flex items-center gap-2 bg-white rounded-xl px-3 py-2 shadow-[0_18px_36px_-10px_rgba(9,20,66,0.35)] text-slate-900 absolute -right-7 top-11 border border-slate-100">
        <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 inline-flex items-center justify-center shrink-0">
          <FileCheck2 className="w-3.5 h-3.5" />
        </span>
        <div>
          <p className="text-[10px] font-bold text-slate-900">Nilai Tersimpan</p>
          <p className="text-[10px] font-mono font-semibold text-[#1946f5] tabular-nums">92,00</p>
        </div>
      </div>

      {/* Floating bottom-left mini card */}
      <div className="hidden sm:flex flex-col items-center text-center bg-white rounded-xl px-3.5 py-2.5 shadow-[0_18px_36px_-10px_rgba(9,20,66,0.4)] text-slate-900 absolute -left-7 bottom-4 border border-slate-100 w-28">
        <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 inline-flex items-center justify-center mb-1">
          <Check className="w-3.5 h-3.5" />
        </span>
        <p className="text-[9px] text-slate-500 leading-tight">Rapor Semester</p>
        <p className="text-xs font-bold text-slate-900 mt-0.5 tabular-nums">Siap PDF</p>
      </div>
    </div>
  );
};

export const AuthPortal: React.FC<AuthPortalProps> = ({
  onGoogleLogin,
  authLoading,
  authError,
}) => {
  const { runWithFeedback } = useActionFeedback();
  const initialPortal = getInitialRememberedPortal();
  const [selectedRole, setSelectedRole] = useState<PortalRoleMode>(initialPortal.role);
  const [rememberPortal, setRememberPortal] = useState<boolean>(initialPortal.remember);
  const [nisn, setNisn] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [publicReport, setPublicReport] = useState<PublicReportData | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  const [loginConfig, setLoginConfig] = useState<PublicLoginConfig>({
    schoolName: 'E-Rapor Digital',
    schoolLogoUrl: '',
    loginSlidesJson: '[]',
    portalEnabled: true,
  });
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isSlidePaused, setIsSlidePaused] = useState(false);
  const [failedSlideImages, setFailedSlideImages] = useState<Record<string, boolean>>({});
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/public/login-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || typeof data !== 'object') return;
        setLoginConfig({
          schoolName:
            typeof data.schoolName === 'string' && data.schoolName.trim()
              ? data.schoolName.trim()
              : 'E-Rapor Digital',
          schoolLogoUrl: typeof data.schoolLogoUrl === 'string' ? data.schoolLogoUrl : '',
          loginSlidesJson:
            typeof data.loginSlidesJson === 'string' ? data.loginSlidesJson : '[]',
          portalEnabled: data.portalEnabled !== false,
        });
      })
      .catch(() => {
        // Keep defaults quietly if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const slides: LoginSlideItem[] = useMemo(() => {
    const parsed = parseLoginSlidesJson(loginConfig.loginSlidesJson);
    return parsed.length > 0 ? parsed : DEFAULT_LOGIN_SLIDES;
  }, [loginConfig.loginSlidesJson]);

  const safeActiveIdx = activeSlideIdx >= slides.length ? 0 : activeSlideIdx;

  useEffect(() => {
    if (slides.length <= 1 || isSlidePaused) return;
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [slides.length, isSlidePaused]);

  useEffect(() => {
    try {
      if (rememberPortal) {
        window.localStorage.setItem(PORTAL_STORAGE_KEY, selectedRole);
      } else {
        window.localStorage.removeItem(PORTAL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [rememberPortal, selectedRole]);

  const handlePortalSignIn = async () => {
    await onGoogleLogin(selectedRole);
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

  const activeSlide = slides[safeActiveIdx] ?? DEFAULT_LOGIN_SLIDES[0];
  const activeSlideImageUrl = normalizeSafeImageUrl(activeSlide.imageUrl);
  const showCustomDriveImage =
    Boolean(activeSlideImageUrl) && !failedSlideImages[activeSlide.id];
  const safeLogoUrl = normalizeSafeImageUrl(loginConfig.schoolLogoUrl);
  const activeRoleMeta =
    PORTAL_ROLES.find((role) => role.id === selectedRole) ?? PORTAL_ROLES[0];

  return (
    <div className="min-h-screen w-full bg-[#e9edf5] flex items-center justify-center p-3 sm:p-6 lg:p-10">
      {/* Crisp White Outer Frame Container matching reference UI */}
      <div className="w-full max-w-[1060px] bg-white p-3.5 sm:p-5 rounded-xl shadow-[0_24px_60px_-15px_rgba(15,23,42,0.12)] grid grid-cols-1 lg:grid-cols-2 items-stretch">
        {/* Left Cobalt-Blue Slideshow Showcase Panel */}
        <div
          onMouseEnter={() => setIsSlidePaused(true)}
          onMouseLeave={() => setIsSlidePaused(false)}
          className="relative bg-[#1946f5] text-white rounded-lg overflow-hidden px-6 py-7 sm:px-9 sm:py-9 lg:px-10 lg:py-10 flex flex-col justify-between min-h-[450px] lg:min-h-[600px]"
        >
          {/* Decorative background shapes inspired by reference UI */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {/* Soft overlapping squares mid-left */}
            <div className="absolute left-12 top-28 w-12 h-12 rounded bg-white/10" />
            <div className="absolute left-16 top-32 w-10 h-10 rounded border border-white/15" />
            {/* Top-right vertical dashed stripes */}
            <svg className="absolute right-3 top-2 w-12 h-24 opacity-25" viewBox="0 0 48 96">
              <g stroke="#ffffff" strokeWidth="1.5" strokeDasharray="4 4">
                <line x1="8" y1="0" x2="8" y2="96" />
                <line x1="18" y1="0" x2="18" y2="96" />
                <line x1="28" y1="0" x2="28" y2="96" />
                <line x1="38" y1="0" x2="38" y2="96" />
              </g>
            </svg>
            {/* Bottom-left subtle dot grid */}
            <div className="absolute left-5 bottom-5 grid grid-cols-5 gap-2 opacity-25">
              {Array.from({ length: 20 }).map((_, dotIdx) => (
                <span key={dotIdx} className="w-1 h-1 rounded-full bg-white" />
              ))}
            </div>
            {/* Soft translucent quarter circle bottom-right */}
            <div className="absolute -right-10 bottom-20 w-40 h-40 rounded-full bg-white/10" />
          </div>

          {/* Top-Left Brand Lockup */}
          <div className="relative z-10 flex items-center gap-2.5">
            {safeLogoUrl && !logoFailed ? (
              <span className="w-7 h-7 rounded-lg bg-white p-0.5 inline-flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={safeLogoUrl}
                  alt={loginConfig.schoolName}
                  onError={() => setLogoFailed(true)}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </span>
            ) : (
              <span className="w-7 h-7 rounded-lg bg-white text-[#1946f5] inline-flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </span>
            )}
            <span className="font-display font-bold text-base sm:text-[17px] tracking-tight truncate">
              {loginConfig.schoolName || 'E-Rapor Digital'}
            </span>
          </div>

          {/* Centerpiece Slide Visual (Drive Image or Crisp Built-in Preview Card) */}
          <div className="relative z-10 my-6 flex items-center justify-center">
            {slides.length > 1 && (
              <button
                type="button"
                aria-label="Slide sebelumnya"
                onClick={() =>
                  setActiveSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)
                }
                className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors absolute left-0 z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            {showCustomDriveImage && activeSlideImageUrl ? (
              <div className="w-full max-w-[330px] mx-auto bg-white rounded-2xl p-2 shadow-[0_24px_48px_-12px_rgba(9,20,66,0.45)]">
                <div className="aspect-[16/11] w-full rounded-xl overflow-hidden bg-slate-100">
                  <img
                    src={activeSlideImageUrl}
                    alt={activeSlide.title}
                    onError={() =>
                      setFailedSlideImages((prev) => ({
                        ...prev,
                        [activeSlide.id]: true,
                      }))
                    }
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            ) : (
              <DefaultSlidePreviewCard slideIndex={safeActiveIdx} />
            )}

            {slides.length > 1 && (
              <button
                type="button"
                aria-label="Slide berikutnya"
                onClick={() => setActiveSlideIdx((prev) => (prev + 1) % slides.length)}
                className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors absolute right-0 z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Bottom Centered Headline, Description & Pagination Dots */}
          <div className="relative z-10 text-center space-y-2.5 max-w-[360px] mx-auto">
            <h2 className="font-display text-[22px] sm:text-[26px] font-bold tracking-tight leading-snug">
              {activeSlide.title}
            </h2>
            {activeSlide.description && (
              <p className="text-[12.5px] sm:text-[13px] text-blue-100/90 leading-relaxed">
                {activeSlide.description}
              </p>
            )}

            {slides.length > 1 && (
              <div
                className="flex items-center justify-center gap-1.5 pt-2"
                role="tablist"
                aria-label="Pilih slide informasi"
              >
                {slides.map((slide, idx) => {
                  const isCurrent = idx === safeActiveIdx;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`Slide ${idx + 1}: ${slide.title}`}
                      onClick={() => setActiveSlideIdx(idx)}
                      className={`h-1.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                        isCurrent
                          ? 'w-6 bg-white'
                          : 'w-1.5 bg-white/40 hover:bg-white/75'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Pure-White Login & Public NISN Lookup Panel */}
        <div className="bg-white px-4 py-7 sm:px-9 sm:py-9 lg:px-12 lg:py-10 flex flex-col justify-between">
          <div className="my-auto w-full max-w-[360px] mx-auto space-y-5">
            {/* Heading */}
            <div className="text-center space-y-1">
              <h1 className="font-display text-[23px] sm:text-[25px] font-bold tracking-tight text-slate-950">
                Masuk ke E-Rapor
              </h1>
              <p className="text-[13px] text-slate-400">
                Kelola nilai sekolah atau cek rapor peserta didik
              </p>
            </div>

            {/* Staff / Teacher Portal Role Grid + Google Sign-In */}
            <div className="space-y-3">
              <div
                className="grid grid-cols-2 gap-2"
                role="group"
                aria-label="Pilih portal peran"
              >
                {PORTAL_ROLES.map((role) => {
                  const Icon = role.icon;
                  const isActive = selectedRole === role.id;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setSelectedRole(role.id)}
                      className={`text-left px-3 py-2.5 rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1946f5] ${
                        isActive
                          ? 'border-[#1946f5] bg-[#eff4ff] text-slate-950'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isActive ? 'text-[#1946f5]' : 'text-slate-400'
                            }`}
                          />
                          <span className="text-[13px] font-semibold truncate">
                            {role.label}
                          </span>
                        </div>
                        {isActive && (
                          <Check className="w-3.5 h-3.5 text-[#1946f5] shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {role.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handlePortalSignIn}
                disabled={authLoading}
                className="w-full h-11 inline-flex items-center justify-center gap-2.5 px-4 text-sm font-semibold text-white bg-[#1946f5] hover:bg-[#143ad4] disabled:opacity-60 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1946f5] focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
              >
                <span className="w-5 h-5 rounded-md bg-white inline-flex items-center justify-center shrink-0">
                  <GoogleMark className="w-3.5 h-3.5" />
                </span>
                <span>
                  {authLoading
                    ? 'Menghubungkan Google...'
                    : `Masuk ${activeRoleMeta.label} dengan Google`}
                </span>
              </button>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs text-slate-500">
                <input
                  type="checkbox"
                  checked={rememberPortal}
                  onChange={(e) => setRememberPortal(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#1946f5] focus:ring-[#1946f5]"
                />
                <span>Ingat pilihan portal di perangkat ini</span>
              </label>
            </div>

            {/* Clean Divider */}
            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-slate-200" />
              <span className="mx-3 text-xs text-slate-400 whitespace-nowrap">
                Atau cek rapor dengan NISN
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            {/* Student NISN Report Lookup */}
            <form onSubmit={handleLookup} className="space-y-2.5">
              <div>
                <label htmlFor="portal-nisn" className="sr-only">
                  Nomor NISN Peserta Didik
                </label>
                <input
                  id="portal-nisn"
                  type="text"
                  inputMode="numeric"
                  value={nisn}
                  onChange={(e) => setNisn(e.target.value)}
                  placeholder="Masukkan NISN murid (contoh: 0094128801)"
                  required
                  className="w-full h-11 px-3.5 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1946f5]/15 focus:border-[#1946f5]"
                />
              </div>

              {lookupError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{lookupError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={lookupLoading}
                className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 disabled:opacity-60 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1946f5] whitespace-nowrap shrink-0"
              >
                <Search className="w-4 h-4 text-slate-500 shrink-0" />
                <span>{lookupLoading ? 'Mencari Rapor...' : 'Lihat Rapor Murid'}</span>
              </button>
            </form>
          </div>

          {/* Bottom Footer Bar matching reference UI */}
          <div className="pt-6 mt-6 flex items-center justify-between text-xs text-slate-400 max-w-[360px] w-full mx-auto lg:max-w-none">
            <span>Kurikulum Merdeka</span>
            <span>E-Rapor Digital · PostgreSQL</span>
          </div>
        </div>
      </div>
    </div>
  );
};
