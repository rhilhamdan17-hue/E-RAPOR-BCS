import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Link2,
  LogOut,
  RotateCcw,
  Save,
  Upload,
  UserCircle2,
  X,
} from 'lucide-react';
import { normalizeSafeImageUrl } from '../types/rapor';
import { useActionFeedback } from '../context/ActionFeedbackContext';

export function getInitials(name: string, email: string): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

interface UserAvatarBadgeProps {
  customAvatarUrl?: string | null;
  gmailPhotoUrl?: string | null;
  name: string;
  email: string;
  sizeClass?: string;
  textSizeClass?: string;
}

export const UserAvatarBadge: React.FC<UserAvatarBadgeProps> = ({
  customAvatarUrl,
  gmailPhotoUrl,
  name,
  email,
  sizeClass = 'w-9 h-9',
  textSizeClass = 'text-xs',
}) => {
  const safeCustom = normalizeSafeImageUrl(customAvatarUrl);
  const safeGmail = normalizeSafeImageUrl(gmailPhotoUrl);
  const [customFailed, setCustomFailed] = useState(false);
  const [gmailFailed, setGmailFailed] = useState(false);

  useEffect(() => {
    setCustomFailed(false);
  }, [safeCustom]);

  useEffect(() => {
    setGmailFailed(false);
  }, [safeGmail]);

  const activeUrl =
    safeCustom && !customFailed
      ? safeCustom
      : safeGmail && !gmailFailed
      ? safeGmail
      : null;

  if (activeUrl) {
    return (
      <img
        src={activeUrl}
        alt={name || email}
        referrerPolicy="no-referrer"
        onError={() => {
          if (activeUrl === safeCustom) {
            setCustomFailed(true);
          } else {
            setGmailFailed(true);
          }
        }}
        className={`${sizeClass} rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-blue-800 text-white font-bold ${textSizeClass} flex items-center justify-center shrink-0 border border-blue-900/20`}
    >
      {getInitials(name, email)}
    </div>
  );
};

async function resizeImageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, WEBP, atau GIF).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file gambar maksimal 10 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = objectUrl;
    });

    const targetSize = 256;
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }

    const srcMin = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.max(0, ((img.naturalWidth || img.width) - srcMin) / 2);
    const sy = Math.max(0, ((img.naturalHeight || img.height) - srcMin) / 2);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetSize, targetSize);
    ctx.drawImage(img, sx, sy, srcMin, srcMin, 0, 0, targetSize, targetSize);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    if (dataUrl.length > 350_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.68);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface AccountProfileModalProps {
  open: boolean;
  onClose: () => void;
  displayName: string;
  email: string;
  roleLabels: string[];
  gmailPhotoUrl: string | null;
  currentAvatarUrl: string;
  onSaveAvatar: (avatarUrl: string, displayName?: string) => Promise<void>;
  onLogout: () => void;
}

export const AccountProfileModal: React.FC<AccountProfileModalProps> = ({
  open,
  onClose,
  displayName,
  email,
  roleLabels,
  gmailPhotoUrl,
  currentAvatarUrl,
  onSaveAvatar,
  onLogout,
}) => {
  const { notifyError } = useActionFeedback();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [draftName, setDraftName] = useState(displayName);
  const [draftAvatarUrl, setDraftAvatarUrl] = useState(currentAvatarUrl);
  const [driveInput, setDriveInput] = useState('');
  const [processingUpload, setProcessingUpload] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drivePreviewError, setDrivePreviewError] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraftName(displayName);
    setDraftAvatarUrl(currentAvatarUrl);
    setDriveInput(
      currentAvatarUrl && !currentAvatarUrl.startsWith('data:image/') ? currentAvatarUrl : ''
    );
    setDrivePreviewError(false);
  }, [open, displayName, currentAvatarUrl]);

  if (!open) return null;

  const isUsingDefaultGmail = !draftAvatarUrl.trim();
  const isUploadedPhoto = draftAvatarUrl.trim().startsWith('data:image/');
  const safeDrivePreview =
    driveInput.trim() && !driveInput.trim().startsWith('data:image/')
      ? normalizeSafeImageUrl(driveInput.trim())
      : null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setProcessingUpload(true);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setDraftAvatarUrl(dataUrl);
      setDriveInput('');
      setDrivePreviewError(false);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Gagal memproses foto yang dipilih.');
    } finally {
      setProcessingUpload(false);
    }
  };

  const handleDriveInputChange = (val: string) => {
    setDriveInput(val);
    setDraftAvatarUrl(val.trim());
    setDrivePreviewError(false);
  };

  const handleUseDefaultGmail = () => {
    setDraftAvatarUrl('');
    setDriveInput('');
    setDrivePreviewError(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = draftAvatarUrl.trim();
    if (cleanUrl && !normalizeSafeImageUrl(cleanUrl)) {
      notifyError('Link foto tidak valid. Gunakan link Google Drive/URL https:// atau upload foto.');
      return;
    }

    setSaving(true);
    try {
      await onSaveAvatar(cleanUrl, draftName.trim() || undefined);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-950">Akun &amp; Foto Profil</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Atur foto akun menggunakan upload foto, link Google Drive, atau foto default Gmail.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            aria-label="Tutup pengaturan akun"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Preview Header */}
          <div className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="relative shrink-0">
              <UserAvatarBadge
                customAvatarUrl={draftAvatarUrl}
                gmailPhotoUrl={gmailPhotoUrl}
                name={draftName}
                email={email}
                sizeClass="w-16 h-16"
                textSizeClass="text-lg"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload foto profil"
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-blue-800 hover:bg-blue-900 text-white flex items-center justify-center border-2 border-white shadow-sm"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-slate-950 truncate">
                {draftName || email}
              </div>
              <div className="text-xs text-slate-500 truncate">{email}</div>
              {roleLabels.length > 0 && (
                <div className="text-[11px] font-semibold text-blue-800 mt-1 truncate">
                  {roleLabels.join(' · ')}
                </div>
              )}
              <div className="mt-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded bg-slate-200 text-slate-700">
                  {isUsingDefaultGmail
                    ? gmailPhotoUrl
                      ? 'Sumber: Default Foto Akun Gmail'
                      : 'Sumber: Inisial Akun (Gmail belum ada foto)'
                    : isUploadedPhoto
                    ? 'Sumber: Upload Foto Perangkat'
                    : 'Sumber: Link Gambar / Google Drive'}
                </span>
              </div>
            </div>
          </div>

          {/* Display Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Tampilan Akun
            </label>
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Nama lengkap guru / operator"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>

          {/* Photo Source Options */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-900">Pilih Sumber Foto Profil</div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Upload from device */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={processingUpload}
                onClick={() => fileInputRef.current?.click()}
                className={`flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-lg border transition-colors ${
                  isUploadedPhoto
                    ? 'bg-blue-50 border-blue-700 text-blue-900'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Upload className="w-4 h-4 shrink-0" />
                {processingUpload ? 'Memproses Foto...' : 'Upload Foto dari Perangkat'}
              </button>

              {/* Default Gmail photo */}
              <button
                type="button"
                onClick={handleUseDefaultGmail}
                className={`flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-lg border transition-colors ${
                  isUsingDefaultGmail
                    ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                {isUsingDefaultGmail ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <RotateCcw className="w-4 h-4 shrink-0" />
                )}
                Default Akun Gmail
              </button>
            </div>

            {/* Google Drive link */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Link2 className="w-3.5 h-3.5 text-blue-800" />
                Atau Tempel Link Google Drive
              </label>
              <input
                type="url"
                value={driveInput}
                onChange={(e) => handleDriveInputChange(e.target.value)}
                placeholder="https://drive.google.com/file/d/.../view"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              />
              <p className="text-[11px] text-slate-500">
                Pastikan akses file di Google Drive disetel ke{' '}
                <span className="font-semibold text-slate-700">
                  &ldquo;Siapa saja yang memiliki link&rdquo;
                </span>
                .
              </p>

              {driveInput.trim() && (
                safeDrivePreview ? (
                  drivePreviewError ? (
                    <p className="text-[11px] text-amber-700 font-medium">
                      Foto Drive belum dapat dimuat. Periksa kembali izin berbagi file Drive Anda.
                    </p>
                  ) : (
                    <div className="flex items-center gap-2.5 pt-1">
                      <img
                        src={safeDrivePreview}
                        alt="Pratinjau Drive"
                        referrerPolicy="no-referrer"
                        onError={() => setDrivePreviewError(true)}
                        className="w-10 h-10 rounded-full object-cover border border-slate-300 bg-white"
                      />
                      <span className="text-[11px] font-semibold text-emerald-700">
                        Pratinjau foto Google Drive berhasil dimuat
                      </span>
                    </div>
                  )
                ) : (
                  <p className="text-[11px] text-red-700 font-medium">
                    Format link harus berupa tautan URL lengkap (diawali https://).
                  </p>
                )
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar Akun
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || processingUpload}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg"
              >
                {saving ? (
                  <>Menyimpan...</>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    Simpan Profil
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export { UserCircle2 };
