import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface DecodedFirebaseToken {
  uid: string;
  sub: string;
  email?: string;
  name?: string;
  aud: string;
  iss: string;
  iat: number;
  exp: number;
  auth_time?: number;
  [key: string]: unknown;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

declare global {
  var _firebaseCertCache: CertCache | undefined;
}

function resolveFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
        projectId?: string;
      };
      if (parsed?.projectId) {
        return parsed.projectId;
      }
    }
  } catch {
    // Ignore file read errors in serverless environments and use fallback ID
  }
  return 'molten-unity-n4cnq';
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const raw = Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(raw) as T;
}

function base64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && global._firebaseCertCache && global._firebaseCertCache.expiresAt > now) {
    return global._firebaseCertCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (HTTP ${res.status})`);
  }

  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  global._firebaseCertCache = {
    certs,
    expiresAt: now + Math.max(60, maxAgeSeconds) * 1000,
  };
  return certs;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedFirebaseToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64);

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Invalid Firebase ID token header.');
  }

  let certs = await fetchGooglePublicCerts(false);
  let pem = certs[header.kid];
  if (!pem) {
    certs = await fetchGooglePublicCerts(true);
    pem = certs[header.kid];
  }
  if (!pem) {
    throw new Error('Unknown Firebase signing key ID.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = base64UrlToBuffer(signatureB64);
  const isValidSignature = verifier.verify(pem, signature);
  if (!isValidSignature) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const projectId = resolveFirebaseProjectId();
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSeconds = Math.floor(Date.now() / 1000);

  const exp = typeof payload.exp === 'number' ? payload.exp : 0;
  const iat = typeof payload.iat === 'number' ? payload.iat : 0;
  const authTime = typeof payload.auth_time === 'number' ? payload.auth_time : 0;
  const aud = typeof payload.aud === 'string' ? payload.aud : '';
  const iss = typeof payload.iss === 'string' ? payload.iss : '';
  const sub = typeof payload.sub === 'string' ? payload.sub : '';

  if (exp <= nowSeconds) {
    throw new Error('Firebase ID token has expired.');
  }
  if (iat > nowSeconds + 300) {
    throw new Error('Firebase ID token issued in the future.');
  }
  if (authTime > nowSeconds + 300) {
    throw new Error('Firebase ID token auth_time in the future.');
  }
  if (aud !== projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (iss !== expectedIssuer) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (!sub || sub.length > 128) {
    throw new Error('Firebase ID token subject invalid.');
  }

  return {
    ...payload,
    uid: sub,
    sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    aud,
    iss,
    iat,
    exp,
    auth_time: authTime,
  };
}

export const adminAuth = {
  verifyIdToken: verifyFirebaseIdToken,
};
