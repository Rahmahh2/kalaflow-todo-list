import crypto from 'node:crypto';

export interface SessionPayload {
  userId: string;
  email: string;
  exp: number;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!salt || !expectedHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function signSessionToken(
  payload: { userId: string; email: string },
  secret: string,
  nowMs: number = Date.now()
): string {
  const fullPayload: SessionPayload = {
    userId: payload.userId,
    email: payload.email,
    exp: nowMs + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string,
  secret: string,
  nowMs: number = Date.now()
): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!parsed.userId || !parsed.email || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp <= nowMs) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function validateEmailInput(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return 'Email wajib diisi.';
  if (trimmed.length > 120) return 'Email terlalu panjang.';
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) return 'Format email tidak valid.';
  return null;
}

export function validatePasswordInput(password: string): string | null {
  if (!password) return 'Kata sandi wajib diisi.';
  if (password.length < 8) return 'Kata sandi minimal 8 karakter.';
  if (password.length > 128) return 'Kata sandi terlalu panjang.';
  return null;
}

export function validateDisplayNameInput(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Nama lengkap wajib diisi.';
  if (trimmed.length < 2) return 'Nama lengkap minimal 2 karakter.';
  if (trimmed.length > 60) return 'Nama lengkap maksimal 60 karakter.';
  return null;
}
