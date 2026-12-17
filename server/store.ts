import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Category,
  DailyMoodId,
  DailyReflection,
  FocusSession,
  Habit,
  Task,
  UserProfile,
  UserRoleId,
  UserSettings,
  WorkspacePayload,
} from '../src/types/productivity.ts';
import { createInitialSeedData, getTodayISODate } from '../src/utils/productivity.ts';
import { hashPassword } from './auth.ts';

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRoleId;
  bio: string;
  isDemo: boolean;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

interface StoreDatabase {
  users: StoredUserRecord[];
  workspaces: Record<string, WorkspacePayload>;
}

function resolveDataDir(): string {
  const preferred = path.resolve(process.cwd(), 'data');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.resolve('/tmp', 'allinone-todo-data');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

const DATA_DIR = resolveDataDir();
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const SECRET_PATH = path.resolve(DATA_DIR, 'session.secret');

if (!STORE_PATH.startsWith(DATA_DIR + path.sep) || !SECRET_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path resolution');
}

export function getOrCreateSessionSecret(): string {
  try {
    if (fs.existsSync(SECRET_PATH)) {
      const existing = fs.readFileSync(SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_PATH, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  dailyTaskGoal: 5,
  defaultFocusMinutes: 25,
  gradientTheme: 'ocean',
  theme: 'light',
  soundEnabled: true,
  weekStartsOn: 'monday',
  notificationsEnabled: true,
  defaultReminderMinutes: 15,
  pomodoroAutoBreak: false,
};

function createEmptyWorkspace(): WorkspacePayload {
  return {
    categories: [
      {
        id: 'personal',
        name: 'Personal',
        isBuiltIn: true,
        isVisible: true,
        accentHex: '#0D9488',
        iconKey: 'user',
        weeklyTarget: 4,
        description: 'Keseimbangan hidup, kesehatan & finansial',
      },
      {
        id: 'akademik',
        name: 'Akademik',
        isBuiltIn: true,
        isVisible: true,
        accentHex: '#2563EB',
        iconKey: 'graduation',
        weeklyTarget: 5,
        description: 'Riset, kuliah & pengembangan keahlian',
      },
      {
        id: 'pekerjaan',
        name: 'Pekerjaan',
        isBuiltIn: true,
        isVisible: true,
        accentHex: '#6366F1',
        iconKey: 'briefcase',
        weeklyTarget: 6,
        description: 'Deliverable sprint, klien & kolaborasi',
      },
    ],
    tasks: [],
    habits: [],
    focusSessions: [],
    dailyReflections: {},
    settings: { ...DEFAULT_USER_SETTINGS },
  };
}

export function createStarterWorkspace(): WorkspacePayload {
  const seed = createInitialSeedData(getTodayISODate());
  return {
    categories: seed.categories,
    tasks: seed.tasks,
    habits: seed.habits,
    focusSessions: seed.focusSessions,
    dailyReflections: {},
    settings: { ...DEFAULT_USER_SETTINGS },
  };
}

function readDb(): StoreDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const empty: StoreDatabase = { users: [], workspaces: {} };
    fs.writeFileSync(STORE_PATH, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      workspaces: parsed.workspaces && typeof parsed.workspaces === 'object' ? parsed.workspaces : {},
    };
  } catch {
    return { users: [], workspaces: {} };
  }
}

function writeDb(db: StoreDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.tmp.json`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function toPublicProfile(record: StoredUserRecord): UserProfile {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    bio: record.bio,
    isDemo: record.isDemo,
    createdAt: record.createdAt,
  };
}

export function findUserByEmail(email: string): StoredUserRecord | null {
  const normalized = email.trim().toLowerCase();
  const db = readDb();
  return db.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export function findUserById(userId: string): StoredUserRecord | null {
  const db = readDb();
  return db.users.find((u) => u.id === userId) ?? null;
}

export function createUserAccount(input: {
  name: string;
  email: string;
  password: string;
  role: UserRoleId;
  includeStarterData: boolean;
}): { user: UserProfile; workspace: WorkspacePayload } {
  const db = readDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('EMAIL_EXISTS');
  }

  const { salt, hash } = hashPassword(input.password);
  const id = `usr-${crypto.randomUUID()}`;
  const record: StoredUserRecord = {
    id,
    name: input.name.trim(),
    email: normalizedEmail,
    role: input.role,
    bio: '',
    isDemo: false,
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: new Date().toISOString(),
  };

  const workspace = input.includeStarterData
    ? createStarterWorkspace()
    : createEmptyWorkspace();

  db.users.push(record);
  db.workspaces[id] = workspace;
  writeDb(db);

  return { user: toPublicProfile(record), workspace };
}

export function getOrCreateDemoAccount(): { user: UserProfile; workspace: WorkspacePayload } {
  const db = readDb();
  const demoEmail = 'tamu@allinone.app';
  let record = db.users.find((u) => u.email === demoEmail);

  if (!record) {
    const randomPass = crypto.randomBytes(24).toString('hex');
    const { salt, hash } = hashPassword(randomPass);
    record = {
      id: 'usr-demo-workspace',
      name: 'Raka Pratama',
      email: demoEmail,
      role: 'Multi-Peran',
      bio: 'Mahasiswa tingkat akhir & pekerja kreatif yang menyatukan seluruh jadwal dalam satu ruang.',
      isDemo: true,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };
    db.users.push(record);
  }

  if (!db.workspaces[record.id]) {
    db.workspaces[record.id] = createStarterWorkspace();
  }
  writeDb(db);

  return {
    user: toPublicProfile(record),
    workspace: getUserWorkspace(record.id),
  };
}

function sanitizeDailyReflections(
  input: unknown
): Record<string, DailyReflection> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const validMoods: DailyMoodId[] = ['focused', 'steady', 'energized', 'tired'];
  const result: Record<string, DailyReflection> = {};
  const entries = Object.entries(input as Record<string, unknown>).slice(0, 400);
  for (const [dateKey, raw] of entries) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const item = raw as Partial<DailyReflection>;
    const mood: DailyMoodId = validMoods.includes(item.mood as DailyMoodId)
      ? (item.mood as DailyMoodId)
      : 'focused';
    const note = typeof item.note === 'string' ? item.note.slice(0, 280) : '';
    const updatedAt =
      typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString();
    result[dateKey] = {
      date: dateKey,
      mood,
      note,
      updatedAt,
    };
  }
  return result;
}

export function getUserWorkspace(userId: string): WorkspacePayload {
  const db = readDb();
  const ws = db.workspaces[userId];
  if (ws) {
    return {
      categories: Array.isArray(ws.categories) ? ws.categories : createEmptyWorkspace().categories,
      tasks: Array.isArray(ws.tasks) ? ws.tasks : [],
      habits: Array.isArray(ws.habits) ? ws.habits : [],
      focusSessions: Array.isArray(ws.focusSessions) ? ws.focusSessions : [],
      dailyReflections: sanitizeDailyReflections(ws.dailyReflections),
      settings: {
        ...DEFAULT_USER_SETTINGS,
        ...(ws.settings ?? {}),
        gradientTheme:
          ws.settings?.gradientTheme === 'ocean' ||
          ws.settings?.gradientTheme === 'emerald' ||
          ws.settings?.gradientTheme === 'cobalt'
            ? ws.settings.gradientTheme
            : 'ocean',
      },
    };
  }
  const fresh = createEmptyWorkspace();
  db.workspaces[userId] = fresh;
  writeDb(db);
  return fresh;
}

export function saveUserWorkspaceContent(
  userId: string,
  data: {
    categories: Category[];
    tasks: Task[];
    habits: Habit[];
    focusSessions: FocusSession[];
    dailyReflections?: Record<string, DailyReflection>;
  }
): WorkspacePayload {
  const db = readDb();
  const existing = db.workspaces[userId] ?? createEmptyWorkspace();
  const dailyReflections =
    data.dailyReflections !== undefined
      ? sanitizeDailyReflections(data.dailyReflections)
      : sanitizeDailyReflections(existing.dailyReflections);
  const updated: WorkspacePayload = {
    categories: data.categories.slice(0, 16),
    tasks: data.tasks.slice(0, 500),
    habits: data.habits.slice(0, 100),
    focusSessions: data.focusSessions.slice(0, 500),
    dailyReflections,
    settings: { ...DEFAULT_USER_SETTINGS, ...(existing.settings ?? {}) },
  };
  db.workspaces[userId] = updated;
  writeDb(db);
  return updated;
}

export function updateUserProfile(
  userId: string,
  updates: { name: string; role: UserRoleId; bio: string }
): UserProfile | null {
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  db.users[idx] = {
    ...db.users[idx],
    name: updates.name.trim(),
    role: updates.role,
    bio: updates.bio.trim().slice(0, 240),
  };
  writeDb(db);
  return toPublicProfile(db.users[idx]);
}

export function updateUserSettings(
  userId: string,
  updates: Partial<UserSettings>
): UserSettings {
  const db = readDb();
  const existing = db.workspaces[userId] ?? createEmptyWorkspace();
  const merged: UserSettings = {
    ...DEFAULT_USER_SETTINGS,
    ...(existing.settings ?? {}),
    ...updates,
  };
  merged.dailyTaskGoal = Math.min(20, Math.max(1, Math.round(merged.dailyTaskGoal)));
  merged.defaultFocusMinutes = Math.min(
    180,
    Math.max(1, Math.round(Number(merged.defaultFocusMinutes) || 25))
  );
  merged.defaultReminderMinutes = Math.min(
    120,
    Math.max(0, Math.round(Number(merged.defaultReminderMinutes ?? 15)))
  );
  if (
    merged.gradientTheme !== 'ocean' &&
    merged.gradientTheme !== 'emerald' &&
    merged.gradientTheme !== 'cobalt'
  ) {
    merged.gradientTheme = 'ocean';
  }
  db.workspaces[userId] = {
    ...existing,
    settings: merged,
  };
  writeDb(db);
  return merged;
}

export function updateUserPassword(userId: string, newPassword: string): boolean {
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) return false;
  const { salt, hash } = hashPassword(newPassword);
  db.users[idx] = {
    ...db.users[idx],
    passwordHash: hash,
    passwordSalt: salt,
  };
  writeDb(db);
  return true;
}

export function resetUserWorkspaceToStarter(userId: string): WorkspacePayload {
  const db = readDb();
  const existing = db.workspaces[userId] ?? createEmptyWorkspace();
  const starter = createStarterWorkspace();
  const updated: WorkspacePayload = {
    ...starter,
    dailyReflections: {},
    settings: { ...DEFAULT_USER_SETTINGS, ...(existing.settings ?? {}) },
  };
  db.workspaces[userId] = updated;
  writeDb(db);
  return updated;
}
