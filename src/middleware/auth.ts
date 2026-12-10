import { Request, Response, NextFunction } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUserContext, MemberContext } from '../db/repository.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  ctx?: MemberContext;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk terlebih dahulu.' });
  }

  const token = authHeader.split('Bearer ')[1];
  let decodedToken: DecodedIdToken;
  try {
    decodedToken = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Autentikasi gagal atau sesi telah berakhir.' });
  }

  req.user = decodedToken;

  try {
    const ctx = await getOrCreateUserContext(
      decodedToken.uid,
      decodedToken.email || '',
      decodedToken.name || decodedToken.email?.split('@')[0] || 'Guru'
    );
    req.ctx = ctx;
    next();
  } catch (error) {
    console.error('Error loading member context from database:', error);
    return res.status(500).json({ error: 'Gagal memuat data akun dari database.' });
  }
};
