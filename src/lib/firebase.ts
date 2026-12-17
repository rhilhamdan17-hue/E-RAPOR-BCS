import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  UserCredential,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const googleAuthProvider = new GoogleAuthProvider();
DRIVE_SCOPES.forEach((scope) => googleAuthProvider.addScope(scope));
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

// Cache the Google OAuth access token strictly in memory (never localStorage/sessionStorage).
let cachedDriveAccessToken: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedDriveAccessToken = null;
  }
});

export function clearDriveAccessToken(): void {
  cachedDriveAccessToken = null;
}

export function cacheDriveTokenFromResult(result: UserCredential): string | null {
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedDriveAccessToken = credential.accessToken;
    return cachedDriveAccessToken;
  }
  return null;
}

export async function signInWithGoogleAndCacheToken(): Promise<UserCredential> {
  const result = await signInWithPopup(auth, googleAuthProvider);
  cacheDriveTokenFromResult(result);
  return result;
}

function mapDriveAuthError(err: unknown): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error('Jendela izin Google Drive ditutup sebelum selesai.');
  }
  if (code === 'auth/popup-blocked') {
    return new Error(
      'Pop-up browser diblokir. Izinkan pop-up agar aplikasi dapat mengunggah foto ke Google Drive Anda.'
    );
  }
  if (code === 'auth/user-mismatch') {
    return new Error(
      'Akun Google yang dipilih berbeda dengan akun yang sedang login. Gunakan akun Google yang sama.'
    );
  }
  if (err instanceof Error) return err;
  return new Error('Gagal mendapatkan izin unggah ke Google Drive.');
}

export async function requestFreshDriveAccessToken(): Promise<string> {
  const currentUser = auth.currentUser;
  const provider = new GoogleAuthProvider();
  DRIVE_SCOPES.forEach((scope) => provider.addScope(scope));
  if (currentUser?.email) {
    provider.setCustomParameters({
      prompt: 'consent',
      login_hint: currentUser.email,
    });
  } else {
    provider.setCustomParameters({ prompt: 'consent' });
  }

  try {
    const result = currentUser
      ? await reauthenticateWithPopup(currentUser, provider)
      : await signInWithPopup(auth, provider);
    const token = cacheDriveTokenFromResult(result);
    if (!token) {
      throw new Error(
        'Izin akses Google Drive tidak diperoleh. Pastikan Anda menyetujui akses Google Drive saat masuk.'
      );
    }
    return token;
  } catch (err: unknown) {
    throw mapDriveAuthError(err);
  }
}

export async function getOrRequestDriveAccessToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedDriveAccessToken) {
    return cachedDriveAccessToken;
  }
  return requestFreshDriveAccessToken();
}

