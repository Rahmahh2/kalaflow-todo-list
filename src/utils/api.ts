import {
  Category,
  DailyReflection,
  FocusSession,
  Habit,
  Task,
  UserProfile,
  UserRoleId,
  UserSettings,
  WorkspacePayload,
} from '../types/productivity';

export interface AuthSessionResponse {
  user: UserProfile;
  workspace: WorkspacePayload;
  token?: string;
}

export interface SessionCheckResponse {
  authenticated?: boolean;
  user: UserProfile | null;
  workspace: WorkspacePayload | null;
  token?: string;
}

const SESSION_TOKEN_KEY = 'kalaflow_session_token';
let inMemoryToken: string | null = null;

function readSessionToken(): string | null {
  if (inMemoryToken) return inMemoryToken;
  try {
    const stored = window.sessionStorage.getItem(SESSION_TOKEN_KEY);
    if (stored) {
      inMemoryToken = stored;
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return null;
}

function writeSessionToken(token: string | null | undefined): void {
  if (!token) return;
  inMemoryToken = token;
  try {
    window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  } catch {
    // Ignore storage access errors
  }
}

function clearSessionToken(): void {
  inMemoryToken = null;
  try {
    window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // Ignore storage access errors
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  const token = readSessionToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      clearSessionToken();
    }
    const message =
      typeof data?.error === 'string'
        ? data.error
        : 'Terjadi kesalahan saat menghubungi server.';
    throw new Error(message);
  }
  return data as T;
}

export async function fetchCurrentSession(): Promise<SessionCheckResponse> {
  const res = await requestJson<SessionCheckResponse>('/api/auth/me', { method: 'GET' });
  if (res.authenticated && res.token) {
    writeSessionToken(res.token);
  } else if (res.authenticated === false) {
    clearSessionToken();
  }
  return res;
}

export async function registerAccount(payload: {
  name: string;
  email: string;
  password: string;
  role: UserRoleId;
  includeStarterData: boolean;
}): Promise<AuthSessionResponse> {
  const res = await requestJson<AuthSessionResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  writeSessionToken(res.token);
  return res;
}

export async function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const res = await requestJson<AuthSessionResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  writeSessionToken(res.token);
  return res;
}

export async function loginDemoAccount(): Promise<AuthSessionResponse> {
  const res = await requestJson<AuthSessionResponse>('/api/auth/demo', {
    method: 'POST',
  });
  writeSessionToken(res.token);
  return res;
}

export async function logoutAccount(): Promise<{ ok: boolean }> {
  try {
    return await requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  } finally {
    clearSessionToken();
  }
}

export function saveWorkspaceContent(payload: {
  categories: Category[];
  tasks: Task[];
  habits: Habit[];
  focusSessions: FocusSession[];
  dailyReflections?: Record<string, DailyReflection>;
}): Promise<{ workspace: WorkspacePayload }> {
  return requestJson<{ workspace: WorkspacePayload }>('/api/workspace', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function resetStarterWorkspace(): Promise<{ workspace: WorkspacePayload }> {
  return requestJson<{ workspace: WorkspacePayload }>('/api/workspace/reset-starter', {
    method: 'POST',
  });
}

export function updateProfileSettings(payload: {
  name: string;
  role: UserRoleId;
  bio: string;
}): Promise<{ user: UserProfile }> {
  return requestJson<{ user: UserProfile }>('/api/settings/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function updateUserPreferences(
  payload: Partial<UserSettings>
): Promise<{ settings: UserSettings }> {
  return requestJson<{ settings: UserSettings }>('/api/settings/preferences', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function updateAccountPassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/settings/password', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
