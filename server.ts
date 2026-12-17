import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import type { Request, Response, NextFunction } from 'express';
import type { GradientThemeId, UserRoleId } from './src/types/productivity.ts';
import {
  signSessionToken,
  validateDisplayNameInput,
  validateEmailInput,
  validatePasswordInput,
  verifyPassword,
  verifySessionToken,
} from './server/auth.ts';
import {
  createUserAccount,
  findUserByEmail,
  findUserById,
  getOrCreateDemoAccount,
  getOrCreateSessionSecret,
  getUserWorkspace,
  resetUserWorkspaceToStarter,
  saveUserWorkspaceContent,
  toPublicProfile,
  updateUserPassword,
  updateUserProfile,
  updateUserSettings,
} from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'allinone_session';
const SESSION_SECRET = process.env.SESSION_SECRET || getOrCreateSessionSecret();

const VALID_ROLES: UserRoleId[] = ['Multi-Peran', 'Mahasiswa', 'Pekerja', 'Freelancer'];
const VALID_GRADIENTS: GradientThemeId[] = ['ocean', 'emerald', 'cobalt'];

interface AuthenticatedRequest extends Request {
  authUserId?: string;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    (req.headers.origin?.startsWith('https://') ?? false);

  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
  ];

  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    (req.headers.origin?.startsWith('https://') ?? false);

  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];

  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', attrs.join('; '));
}

function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function verifyMutationCsrf(req: Request, res: Response, next: NextFunction): void {
  const requestedWith = req.headers['x-requested-with'];
  const origin = req.headers.origin;
  const rawHost = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  const host = rawHost ? rawHost.split(',')[0].trim() : undefined;

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        res.status(403).json({ error: 'Permintaan lintas origin ditolak.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Origin tidak valid.' });
      return;
    }
  }

  if (requestedWith !== 'XMLHttpRequest') {
    res.status(403).json({ error: 'Header verifikasi permintaan tidak valid.' });
    return;
  }

  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
    return;
  }
  const payload = verifySessionToken(token, SESSION_SECRET);
  if (!payload) {
    res.status(401).json({ error: 'Sesi telah berakhir. Silakan masuk kembali.' });
    return;
  }
  const user = findUserById(payload.userId);
  if (!user) {
    res.status(401).json({ error: 'Akun pengguna tidak ditemukan.' });
    return;
  }
  req.authUserId = user.id;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const token = extractSessionToken(req);
    if (!token) {
      res.json({ authenticated: false, user: null, workspace: null });
      return;
    }
    const payload = verifySessionToken(token, SESSION_SECRET);
    if (!payload) {
      clearSessionCookie(req, res);
      res.json({ authenticated: false, user: null, workspace: null });
      return;
    }
    const user = findUserById(payload.userId);
    if (!user) {
      clearSessionCookie(req, res);
      res.json({ authenticated: false, user: null, workspace: null });
      return;
    }
    const workspace = getUserWorkspace(user.id);
    res.json({ authenticated: true, user: toPublicProfile(user), workspace, token });
  });

  app.post('/api/auth/register', verifyMutationCsrf, (req, res) => {
    const { name, email, password, role, includeStarterData } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
    ) {
      res.status(400).json({ error: 'Data pendaftaran tidak lengkap.' });
      return;
    }

    const nameErr = validateDisplayNameInput(name);
    if (nameErr) {
      res.status(400).json({ error: nameErr });
      return;
    }

    const emailErr = validateEmailInput(email);
    if (emailErr) {
      res.status(400).json({ error: emailErr });
      return;
    }

    const passErr = validatePasswordInput(password);
    if (passErr) {
      res.status(400).json({ error: passErr });
      return;
    }

    const safeRole: UserRoleId = VALID_ROLES.includes(role) ? role : 'Multi-Peran';

    try {
      const created = createUserAccount({
        name,
        email,
        password,
        role: safeRole,
        includeStarterData: includeStarterData !== false,
      });
      const token = signSessionToken(
        { userId: created.user.id, email: created.user.email },
        SESSION_SECRET
      );
      setSessionCookie(req, res, token);
      res.status(201).json({ ...created, token });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.' });
        return;
      }
      res.status(500).json({ error: 'Gagal mendaftarkan akun.' });
    }
  });

  app.post('/api/auth/login', verifyMutationCsrf, (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const userRecord = findUserByEmail(email);
    if (!userRecord || !verifyPassword(password, userRecord.passwordSalt, userRecord.passwordHash)) {
      res.status(401).json({ error: 'Email atau kata sandi salah.' });
      return;
    }

    const token = signSessionToken(
      { userId: userRecord.id, email: userRecord.email },
      SESSION_SECRET
    );
    setSessionCookie(req, res, token);
    const workspace = getUserWorkspace(userRecord.id);
    res.json({ user: toPublicProfile(userRecord), workspace, token });
  });

  app.post('/api/auth/demo', verifyMutationCsrf, (req, res) => {
    const demo = getOrCreateDemoAccount();
    const token = signSessionToken(
      { userId: demo.user.id, email: demo.user.email },
      SESSION_SECRET
    );
    setSessionCookie(req, res, token);
    res.json({ ...demo, token });
  });

  app.post('/api/auth/logout', verifyMutationCsrf, (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.put('/api/workspace', verifyMutationCsrf, requireAuth, (req: AuthenticatedRequest, res) => {
    const { categories, tasks, habits, focusSessions, dailyReflections } = req.body ?? {};
    if (
      !Array.isArray(categories) ||
      !Array.isArray(tasks) ||
      !Array.isArray(habits) ||
      !Array.isArray(focusSessions)
    ) {
      res.status(400).json({ error: 'Format data workspace tidak valid.' });
      return;
    }

    const updated = saveUserWorkspaceContent(req.authUserId!, {
      categories,
      tasks,
      habits,
      focusSessions,
      dailyReflections:
        dailyReflections && typeof dailyReflections === 'object' && !Array.isArray(dailyReflections)
          ? dailyReflections
          : undefined,
    });
    res.json({ workspace: updated });
  });

  app.post('/api/workspace/reset-starter', verifyMutationCsrf, requireAuth, (req: AuthenticatedRequest, res) => {
    const updated = resetUserWorkspaceToStarter(req.authUserId!);
    res.json({ workspace: updated });
  });

  app.put('/api/settings/profile', verifyMutationCsrf, requireAuth, (req: AuthenticatedRequest, res) => {
    const { name, role, bio } = req.body ?? {};
    if (typeof name !== 'string') {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }
    const nameErr = validateDisplayNameInput(name);
    if (nameErr) {
      res.status(400).json({ error: nameErr });
      return;
    }

    const safeRole: UserRoleId = VALID_ROLES.includes(role) ? role : 'Multi-Peran';
    const safeBio = typeof bio === 'string' ? bio : '';

    const updated = updateUserProfile(req.authUserId!, {
      name,
      role: safeRole,
      bio: safeBio,
    });
    if (!updated) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    res.json({ user: updated });
  });

  app.put('/api/settings/preferences', verifyMutationCsrf, requireAuth, (req: AuthenticatedRequest, res) => {
    const body = req.body ?? {};
    const updates: Record<string, unknown> = {};

    if (typeof body.dailyTaskGoal === 'number' && Number.isFinite(body.dailyTaskGoal)) {
      updates.dailyTaskGoal = body.dailyTaskGoal;
    }
    if (typeof body.defaultFocusMinutes === 'number' && Number.isFinite(body.defaultFocusMinutes)) {
      updates.defaultFocusMinutes = body.defaultFocusMinutes;
    }
    if (VALID_GRADIENTS.includes(body.gradientTheme)) {
      updates.gradientTheme = body.gradientTheme;
    }
    if (body.theme === 'light' || body.theme === 'dark') {
      updates.theme = body.theme;
    }
    if (typeof body.soundEnabled === 'boolean') {
      updates.soundEnabled = body.soundEnabled;
    }
    if (body.weekStartsOn === 'monday' || body.weekStartsOn === 'sunday') {
      updates.weekStartsOn = body.weekStartsOn;
    }
    if (typeof body.notificationsEnabled === 'boolean') {
      updates.notificationsEnabled = body.notificationsEnabled;
    }
    if (
      typeof body.defaultReminderMinutes === 'number' &&
      Number.isFinite(body.defaultReminderMinutes)
    ) {
      updates.defaultReminderMinutes = body.defaultReminderMinutes;
    }
    if (typeof body.pomodoroAutoBreak === 'boolean') {
      updates.pomodoroAutoBreak = body.pomodoroAutoBreak;
    }

    const settings = updateUserSettings(req.authUserId!, updates);
    res.json({ settings });
  });

  app.put('/api/settings/password', verifyMutationCsrf, requireAuth, (req: AuthenticatedRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: 'Kata sandi lama dan baru wajib diisi.' });
      return;
    }

    const userRecord = findUserById(req.authUserId!);
    if (!userRecord) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }

    if (userRecord.isDemo) {
      res.status(403).json({ error: 'Akun demo tamu tidak dapat mengubah kata sandi. Daftar akun pribadi Anda untuk keamanan penuh.' });
      return;
    }

    if (!verifyPassword(currentPassword, userRecord.passwordSalt, userRecord.passwordHash)) {
      res.status(401).json({ error: 'Kata sandi saat ini tidak cocok.' });
      return;
    }

    const passErr = validatePasswordInput(newPassword);
    if (passErr) {
      res.status(400).json({ error: passErr });
      return;
    }

    updateUserPassword(userRecord.id, newPassword);
    res.json({ ok: true });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const hasDistBuild = fs.existsSync(path.resolve(distDir, 'index.html'));
  const isDevCommand =
    process.env.NODE_ENV === 'development' ||
    process.env.npm_lifecycle_event === 'dev' ||
    process.execArgv.some((arg) => arg.includes('tsx'));
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (!isDevCommand && hasDistBuild);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (hasDistBuild) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
