import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  BarChart3,
  CheckSquare,
  FolderCog,
  LayoutDashboard,
  Moon,
  Plus,
  Repeat,
  Search,
  Settings as SettingsIcon,
  Sun,
  Timer,
} from 'lucide-react';
import {
  CategoryIconKey,
  DailyReflection,
  FocusSession,
  FocusSoundscapeId,
  Habit,
  HabitSchedule,
  PriorityLevel,
  ScheduledNotificationItem,
  Subtask,
  Task,
  TaskRecurrence,
  UserProfile,
  UserRoleId,
  UserSettings,
  ViewId,
  WorkspacePayload,
} from './types/productivity';
import {
  clampFocusMinutes,
  clampWeeklyTarget,
  computeSnoozedUntilKey,
  createNextRecurringTask,
  formatTimer,
  getDueScheduledNotifications,
  getTodayISODate,
  getUpcomingTodayNotifications,
  reorderCategory,
} from './utils/productivity';
import { applyGradientThemeToRoot } from './utils/theme';
import {
  BrowserNotificationPermissionState,
  getBrowserNotificationPermission,
  playNotificationChime,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from './utils/notifications';
import { FocusSoundscapeEngine } from './utils/soundscape';
import {
  AuthSessionResponse,
  fetchCurrentSession,
  logoutAccount,
  resetStarterWorkspace,
  saveWorkspaceContent,
  updateAccountPassword,
  updateProfileSettings,
  updateUserPreferences,
} from './utils/api';
import { AreaIcon } from './components/AreaIcon';
import { BrandLogo } from './components/BrandLogo';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { TasksView } from './components/TasksView';
import { HabitsView } from './components/HabitsView';
import { FocusModeView } from './components/FocusModeView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { NotificationCenterPopover } from './components/NotificationCenterPopover';

const NAV_ITEMS: {
  id: Exclude<ViewId, 'settings'>;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'today', label: 'Hari Ini', mobileLabel: 'Hari Ini', icon: LayoutDashboard },
  { id: 'tasks', label: 'Semua Tugas', mobileLabel: 'Tugas', icon: CheckSquare },
  { id: 'habits', label: 'Kebiasaan', mobileLabel: 'Kebiasaan', icon: Repeat },
  { id: 'focus', label: 'Mode Fokus', mobileLabel: 'Fokus', icon: Timer },
  { id: 'analytics', label: 'Analitik', mobileLabel: 'Analitik', icon: BarChart3 },
];

function serializeWorkspaceContent(ws: WorkspacePayload): string {
  return JSON.stringify({
    categories: ws.categories,
    tasks: ws.tasks,
    habits: ws.habits,
    focusSessions: ws.focusSessions,
    dailyReflections: ws.dailyReflections ?? {},
  });
}

function playFocusDoneChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // Ignore audio context restrictions
  }
}

export default function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const todayIso = getTodayISODate(now);
  const currentTimeHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const [sessionLoading, setSessionLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [preAuthDark, setPreAuthDark] = useState<boolean>(false);

  const [activeView, setActiveView] = useState<ViewId>('today');
  const [tasksCategoryFilter, setTasksCategoryFilter] = useState<string>('all');
  const [selectedTaskIdForDrawer, setSelectedTaskIdForDrawer] = useState<string | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [acknowledgedNotifIds, setAcknowledgedNotifIds] = useState<Set<string>>(() => new Set());
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermissionState>(() => getBrowserNotificationPermission());
  const [notice, setNotice] = useState<string | null>(null);

  // Focus Timer & Soundscape state (customizable minutes & seconds)
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [focusPresetMinutes, setFocusPresetMinutes] = useState<number>(25);
  const [focusConfiguredSeconds, setFocusConfiguredSeconds] = useState<number>(25 * 60);
  const [focusSecondsLeft, setFocusSecondsLeft] = useState<number>(25 * 60);
  const [isFocusRunning, setIsFocusRunning] = useState<boolean>(false);
  const [soundscape, setSoundscape] = useState<FocusSoundscapeId>('none');

  const quickAddRef = useRef<HTMLInputElement | null>(null);
  const lastSavedSnapshotRef = useRef<string>('');
  const focusTaskIdRef = useRef<string | null>(focusTaskId);
  const soundEnabledRef = useRef<boolean>(true);
  const pomodoroAutoBreakRef = useRef<boolean>(false);
  const tasksRef = useRef<Task[]>([]);
  const firedBrowserNotifIdsRef = useRef<Set<string>>(new Set());
  const soundEngineRef = useRef<FocusSoundscapeEngine | null>(null);

  if (!soundEngineRef.current && typeof window !== 'undefined') {
    soundEngineRef.current = new FocusSoundscapeEngine();
  }

  focusTaskIdRef.current = focusTaskId;
  soundEnabledRef.current = workspace?.settings.soundEnabled ?? true;
  pomodoroAutoBreakRef.current = workspace?.settings.pomodoroAutoBreak ?? false;
  tasksRef.current = workspace?.tasks ?? [];

  const hydrateSession = useCallback((session: AuthSessionResponse) => {
    lastSavedSnapshotRef.current = serializeWorkspaceContent(session.workspace);
    setUser(session.user);
    setWorkspace(session.workspace);
    const firstActive = session.workspace.tasks.find((t) => !t.completed);
    setFocusTaskId(firstActive?.id ?? null);
    const defaultMins = clampFocusMinutes(session.workspace.settings.defaultFocusMinutes || 25);
    setIsFocusRunning(false);
    setFocusPresetMinutes(defaultMins);
    setFocusConfiguredSeconds(defaultMins * 60);
    setFocusSecondsLeft(defaultMins * 60);
    setActiveView('today');
    setSelectedTaskIdForDrawer(null);
    setIsCategoryModalOpen(false);
    setIsNotificationOpen(false);
    setAcknowledgedNotifIds(new Set());
    firedBrowserNotifIdsRef.current.clear();
  }, []);

  useEffect(() => {
    let active = true;
    fetchCurrentSession()
      .then((session) => {
        if (!active) return;
        if (session.user && session.workspace) {
          hydrateSession({ user: session.user, workspace: session.workspace });
        } else {
          setUser(null);
          setWorkspace(null);
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setWorkspace(null);
      })
      .finally(() => {
        if (active) setSessionLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hydrateSession]);

  // Sync light/dark and brand gradient CSS custom properties
  const isDark = user && workspace ? workspace.settings.theme === 'dark' : preAuthDark;
  const activeGradient = user && workspace ? workspace.settings.gradientTheme : 'ocean';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    applyGradientThemeToRoot(activeGradient);
  }, [activeGradient]);

  // Debounced sync of workspace tasks, categories, habits, and focus sessions to server
  useEffect(() => {
    if (!user || !workspace) return;
    const serialized = serializeWorkspaceContent(workspace);
    if (serialized === lastSavedSnapshotRef.current) return;

    const timer = window.setTimeout(() => {
      saveWorkspaceContent({
        categories: workspace.categories,
        tasks: workspace.tasks,
        habits: workspace.habits,
        focusSessions: workspace.focusSessions,
        dailyReflections: workspace.dailyReflections ?? {},
      })
        .then(() => {
          lastSavedSnapshotRef.current = serialized;
        })
        .catch((err) => {
          setNotice(
            err instanceof Error
              ? err.message
              : 'Gagal menyinkronkan perubahan ke server.'
          );
        });
    }, 220);

    return () => window.clearTimeout(timer);
  }, [user, workspace]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Live local clock tick (every 15 seconds) for timeline & scheduled reminders
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 15_000);
    return () => window.clearInterval(interval);
  }, []);

  // Sync FocusSoundscapeEngine with timer running state
  useEffect(() => {
    const engine = soundEngineRef.current;
    if (!engine) return;
    if (isFocusRunning && soundscape !== 'none') {
      engine.start(soundscape);
    } else {
      engine.stop();
    }
  }, [isFocusRunning, soundscape]);

  useEffect(() => {
    return () => {
      soundEngineRef.current?.stop();
    };
  }, []);

  const dueNotifications =
    user && workspace && workspace.settings.notificationsEnabled
      ? getDueScheduledNotifications(
          workspace.tasks,
          workspace.habits,
          now,
          acknowledgedNotifIds
        )
      : [];

  const upcomingNotifications =
    user && workspace
      ? getUpcomingTodayNotifications(workspace.tasks, workspace.habits, now)
      : [];

  useEffect(() => {
    if (!user || !workspace || !workspace.settings.notificationsEnabled) return;
    if (dueNotifications.length === 0) return;

    const freshItems = dueNotifications.filter(
      (item) => !firedBrowserNotifIdsRef.current.has(item.id)
    );
    if (freshItems.length === 0) return;

    freshItems.forEach((item) => {
      firedBrowserNotifIdsRef.current.add(item.id);
      sendBrowserNotification(`KalaFlow · ${item.title}`, item.subtitle, item.id);
    });

    if (workspace.settings.soundEnabled) {
      playNotificationChime();
    }
  }, [user, workspace, dueNotifications]);

  useEffect(() => {
    if (!user) return;
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [user]);

  const recordFocusSession = useCallback((minutes: number) => {
    const targetTask = tasksRef.current.find((t) => t.id === focusTaskIdRef.current);
    const session: FocusSession = {
      id: `focus-${Date.now()}`,
      taskId: targetTask?.id ?? null,
      taskTitle: targetTask?.title ?? 'Fokus Bebas',
      durationMinutes: Math.max(1, Math.round(minutes)),
      completedAt: getTodayISODate(),
    };
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            focusSessions: [...prev.focusSessions, session],
          }
        : prev
    );
    if (soundEnabledRef.current) {
      playFocusDoneChime();
    }
    if (pomodoroAutoBreakRef.current && minutes > 5) {
      setNotice(
        `Sesi fokus ${session.durationMinutes} menit dicatat! Jeda istirahat 5 menit siap dimulai.`
      );
    } else {
      setNotice(`Sesi fokus ${session.durationMinutes} menit berhasil dicatat.`);
    }
  }, []);

  useEffect(() => {
    if (!isFocusRunning) return;
    const interval = window.setInterval(() => {
      setFocusSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsFocusRunning(false);
          const mins = Math.max(1, Math.round(focusConfiguredSeconds / 60));
          recordFocusSession(mins);
          if (pomodoroAutoBreakRef.current && focusConfiguredSeconds > 5 * 60) {
            const breakSeconds = 5 * 60;
            setFocusPresetMinutes(5);
            setFocusConfiguredSeconds(breakSeconds);
            return breakSeconds;
          }
          return focusConfiguredSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isFocusRunning, focusConfiguredSeconds, recordFocusSession]);

  const handleCompleteFocusNow = () => {
    const elapsedSeconds = focusConfiguredSeconds - focusSecondsLeft;
    const loggedMinutes =
      elapsedSeconds >= 60
        ? Math.round(elapsedSeconds / 60)
        : Math.max(1, Math.round(focusConfiguredSeconds / 60));
    setIsFocusRunning(false);
    setFocusSecondsLeft(focusConfiguredSeconds);
    recordFocusSession(loggedMinutes);
  };

  const handleSetCustomDuration = (minutes: number, seconds: number) => {
    const totalSecs = Math.min(180 * 60, Math.max(10, minutes * 60 + seconds));
    setIsFocusRunning(false);
    setFocusPresetMinutes(Math.max(1, Math.round(totalSecs / 60)));
    setFocusConfiguredSeconds(totalSecs);
    setFocusSecondsLeft(totalSecs);
  };

  const handleAdjustRemainingSeconds = (deltaSeconds: number) => {
    setFocusSecondsLeft((prev) => {
      const next = Math.min(180 * 60, Math.max(10, prev + deltaSeconds));
      if (!isFocusRunning) {
        setFocusConfiguredSeconds(next);
        setFocusPresetMinutes(Math.max(1, Math.round(next / 60)));
      }
      return next;
    });
  };

  const handleUpdateFocusSession = (updated: FocusSession) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            focusSessions: prev.focusSessions.map((s) =>
              s.id === updated.id ? updated : s
            ),
          }
        : prev
    );
    setNotice('Riwayat sesi fokus berhasil diperbarui.');
  };

  const handleDeleteFocusSession = (sessionId: string) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            focusSessions: prev.focusSessions.filter((s) => s.id !== sessionId),
          }
        : prev
    );
  };

  const handleAddTask = (payload: {
    title: string;
    categoryId: string;
    priority: PriorityLevel;
    dueDate: string | null;
    dueTime?: string | null;
    reminderMinutesBefore?: number | null;
    recurrence?: TaskRecurrence;
    estimatedMinutes?: number;
    notes: string;
    subtasks: Subtask[];
  }) => {
    const newTask: Task = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: payload.title,
      notes: payload.notes,
      categoryId: payload.categoryId,
      priority: payload.priority,
      dueDate: payload.dueDate,
      dueTime: payload.dueTime ?? null,
      reminderMinutesBefore: payload.reminderMinutesBefore ?? null,
      recurrence: payload.recurrence ?? 'none',
      snoozedUntil: null,
      estimatedMinutes: payload.estimatedMinutes,
      completed: false,
      completedAt: null,
      subtasks: payload.subtasks,
      createdAt: new Date().toISOString(),
    };

    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            tasks: [newTask, ...prev.tasks],
          }
        : prev
    );
  };

  const handleToggleTask = (taskId: string) => {
    const today = getTodayISODate();
    const target = tasksRef.current.find((t) => t.id === taskId);
    const nextRecurring =
      target && !target.completed ? createNextRecurringTask(target, today) : null;

    setWorkspace((prev) => {
      if (!prev) return prev;
      const updatedTasks = prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? today : null,
              snoozedUntil: null,
            }
          : t
      );
      return {
        ...prev,
        tasks: nextRecurring ? [nextRecurring, ...updatedTasks] : updatedTasks,
      };
    });

    if (nextRecurring) {
      setNotice(
        `Tugas berulang selesai. Jadwal berikutnya dibuat untuk ${nextRecurring.dueDate}.`
      );
    }
  };

  const handleUpdateTask = (updated: Task) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)),
          }
        : prev
    );
    setNotice('Perubahan tugas berhasil disimpan.');
  };

  const handleDeleteTask = (taskId: string) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.filter((t) => t.id !== taskId),
          }
        : prev
    );
    if (focusTaskId === taskId) {
      setFocusTaskId(null);
    }
  };

  const handleClearCompletedTasks = () => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const activeOnly = prev.tasks.filter((t) => !t.completed);
      return {
        ...prev,
        tasks: activeOnly,
      };
    });
    setNotice('Semua tugas yang sudah selesai berhasil dibersihkan.');
  };

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    subtasks: t.subtasks.map((st) =>
                      st.id === subtaskId ? { ...st, completed: !st.completed } : st
                    ),
                  }
                : t
            ),
          }
        : prev
    );
  };

  const handleStartFocusOnTask = (task: Task) => {
    setFocusTaskId(task.id);
    if (!isFocusRunning && task.estimatedMinutes && task.estimatedMinutes > 0) {
      const mins = clampFocusMinutes(task.estimatedMinutes);
      setFocusPresetMinutes(mins);
      setFocusConfiguredSeconds(mins * 60);
      setFocusSecondsLeft(mins * 60);
    }
    setActiveView('focus');
  };

  const handleAddHabit = (payload: {
    title: string;
    categoryId: string;
    schedule: HabitSchedule;
    reminderTime?: string | null;
  }) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            habits: [
              {
                id: `habit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                title: payload.title,
                categoryId: payload.categoryId,
                schedule: payload.schedule,
                reminderTime: payload.reminderTime ?? null,
                snoozedUntil: null,
                completedDates: [],
                createdAt: new Date().toISOString(),
              },
              ...prev.habits,
            ],
          }
        : prev
    );
  };

  const handleUpdateHabit = (updated: Habit) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            habits: prev.habits.map((h) => (h.id === updated.id ? updated : h)),
          }
        : prev
    );
    setNotice('Kebiasaan berhasil diperbarui.');
  };

  const handleToggleHabitDate = (habitId: string, dateIso: string) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            habits: prev.habits.map((h) => {
              if (h.id !== habitId) return h;
              const exists = h.completedDates.includes(dateIso);
              return {
                ...h,
                snoozedUntil: !exists ? null : h.snoozedUntil,
                completedDates: exists
                  ? h.completedDates.filter((d) => d !== dateIso)
                  : [...h.completedDates, dateIso],
              };
            }),
          }
        : prev
    );
  };

  const handleDeleteHabit = (habitId: string) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            habits: prev.habits.filter((h) => h.id !== habitId),
          }
        : prev
    );
  };

  const handleAddCategory = (payload: {
    name: string;
    accentHex: string;
    iconKey: CategoryIconKey;
    weeklyTarget: number;
    description: string;
  }) => {
    const slug = `${payload.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${Date.now().toString(36).slice(-4)}`;

    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            categories: [
              ...prev.categories,
              {
                id: slug,
                name: payload.name,
                isBuiltIn: false,
                isVisible: true,
                accentHex: payload.accentHex,
                iconKey: payload.iconKey,
                weeklyTarget: clampWeeklyTarget(payload.weeklyTarget),
                description: payload.description,
              },
            ],
          }
        : prev
    );
    setNotice(`Area aktivitas "${payload.name}" berhasil ditambahkan.`);
  };

  const handleUpdateCategory = (
    categoryId: string,
    updates: {
      name: string;
      accentHex: string;
      iconKey: CategoryIconKey;
      weeklyTarget: number;
      description: string;
    }
  ) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            categories: prev.categories.map((c) =>
              c.id === categoryId
                ? {
                    ...c,
                    name: updates.name,
                    accentHex: updates.accentHex,
                    iconKey: updates.iconKey,
                    weeklyTarget: clampWeeklyTarget(updates.weeklyTarget),
                    description: updates.description,
                  }
                : c
            ),
          }
        : prev
    );
    setNotice('Area aktivitas berhasil diperbarui.');
  };

  const handleReorderCategory = (categoryId: string, direction: 'up' | 'down') => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            categories: reorderCategory(prev.categories, categoryId, direction),
          }
        : prev
    );
  };

  const handleToggleCategoryVisibility = (categoryId: string) => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const visibleCount = prev.categories.filter((c) => c.isVisible).length;
      const target = prev.categories.find((c) => c.id === categoryId);
      if (target?.isVisible && visibleCount <= 1) {
        setNotice('Minimal satu kategori harus tetap aktif.');
        return prev;
      }
      return {
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === categoryId ? { ...c, isVisible: !c.isVisible } : c
        ),
      };
    });
  };

  const handleDeleteCustomCategory = (categoryId: string) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            categories: prev.categories.filter((c) => c.id !== categoryId),
            tasks: prev.tasks.map((t) =>
              t.categoryId === categoryId ? { ...t, categoryId: 'personal' } : t
            ),
            habits: prev.habits.map((h) =>
              h.categoryId === categoryId ? { ...h, categoryId: 'personal' } : h
            ),
          }
        : prev
    );
    if (tasksCategoryFilter === categoryId) {
      setTasksCategoryFilter('all');
    }
  };

  const handleSaveDailyReflection = (reflection: DailyReflection) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            dailyReflections: {
              ...(prev.dailyReflections ?? {}),
              [reflection.date]: reflection,
            },
          }
        : prev
    );
    setNotice('Refleksi harian berhasil disimpan.');
  };

  const handleSaveProfile = async (payload: {
    name: string;
    role: UserRoleId;
    bio: string;
  }) => {
    const res = await updateProfileSettings(payload);
    setUser(res.user);
  };

  const handleUpdateSettings = async (updates: Partial<UserSettings>) => {
    if (!workspace) return;
    const optimistic: UserSettings = { ...workspace.settings, ...updates };
    setWorkspace((prev) => (prev ? { ...prev, settings: optimistic } : prev));

    if (
      typeof updates.defaultFocusMinutes === 'number' &&
      !isFocusRunning
    ) {
      const safeMins = clampFocusMinutes(updates.defaultFocusMinutes);
      setFocusPresetMinutes(safeMins);
      setFocusConfiguredSeconds(safeMins * 60);
      setFocusSecondsLeft(safeMins * 60);
    }

    try {
      const res = await updateUserPreferences(updates);
      setWorkspace((prev) => (prev ? { ...prev, settings: res.settings } : prev));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal memperbarui pengaturan.');
    }
  };

  const handleChangePassword = async (payload: {
    currentPassword: string;
    newPassword: string;
  }) => {
    await updateAccountPassword(payload);
    setNotice('Kata sandi akun berhasil diperbarui.');
  };

  const handleResetStarterData = async () => {
    const res = await resetStarterWorkspace();
    lastSavedSnapshotRef.current = serializeWorkspaceContent(res.workspace);
    setWorkspace(res.workspace);
    const firstActive = res.workspace.tasks.find((t) => !t.completed);
    setFocusTaskId(firstActive?.id ?? null);
    setNotice('Data contoh awal berhasil dipulihkan.');
  };

  const handleRequestNotificationPermission = async () => {
    const perm = await requestBrowserNotificationPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      setNotice('Notifikasi browser berhasil diaktifkan.');
    } else if (perm === 'denied') {
      setNotice('Izin notifikasi browser ditolak. Anda tetap menerima pengingat di dalam aplikasi.');
    } else {
      setNotice('Pengingat dalam aplikasi aktif.');
    }
  };

  const handleTestNotification = () => {
    if (workspace?.settings.soundEnabled) {
      playNotificationChime();
    }
    const sent = sendBrowserNotification(
      'KalaFlow · Uji Pengingat Jadwal',
      'Pengingat tugas dan kebiasaan Anda berfungsi dengan baik.',
      'kalaflow-test'
    );
    setNotice(
      sent
        ? 'Notifikasi uji dikirim ke browser dan lonceng pengingat.'
        : 'Uji pengingat dalam aplikasi berhasil dijalankan.'
    );
  };

  const handleDismissNotification = (notifId: string) => {
    setAcknowledgedNotifIds((prev) => new Set([...prev, notifId]));
  };

  const handleDismissAllNotifications = () => {
    setAcknowledgedNotifIds((prev) => {
      const next = new Set(prev);
      dueNotifications.forEach((n) => next.add(n.id));
      return next;
    });
  };

  const handleSnoozeNotification = (item: ScheduledNotificationItem, minutes: number) => {
    const snoozedUntil = computeSnoozedUntilKey(new Date(), minutes);
    setAcknowledgedNotifIds((prev) => new Set([...prev, item.id]));
    if (item.sourceType === 'task') {
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              tasks: prev.tasks.map((t) =>
                t.id === item.sourceId ? { ...t, snoozedUntil } : t
              ),
            }
          : prev
      );
    } else {
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              habits: prev.habits.map((h) =>
                h.id === item.sourceId ? { ...h, snoozedUntil } : h
              ),
            }
          : prev
      );
    }
    setNotice(`Pengingat "${item.title}" ditunda ${minutes} menit.`);
  };

  const handleCompleteNotificationSource = (item: ScheduledNotificationItem) => {
    setAcknowledgedNotifIds((prev) => new Set([...prev, item.id]));
    if (item.sourceType === 'task') {
      handleToggleTask(item.sourceId);
    } else {
      handleToggleHabitDate(item.sourceId, todayIso);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutAccount();
    } finally {
      soundEngineRef.current?.stop();
      setIsFocusRunning(false);
      setIsNotificationOpen(false);
      setAcknowledgedNotifIds(new Set());
      firedBrowserNotifIdsRef.current.clear();
      setUser(null);
      setWorkspace(null);
      setActiveView('today');
      setNotice(null);
    }
  };

  const handleNavigate = (view: ViewId, categoryFilter?: string) => {
    if (categoryFilter) {
      setTasksCategoryFilter(categoryFilter);
    } else if (view === 'tasks' && !categoryFilter) {
      setTasksCategoryFilter('all');
    }
    setActiveView(view);
  };

  const handlePrimaryNewTaskAction = () => {
    if (activeView !== 'today' && activeView !== 'tasks') {
      setActiveView('today');
    }
    window.setTimeout(() => {
      quickAddRef.current?.focus();
    }, 60);
  };

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#080C14] bg-brand-ambient flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="animate-pulse">
            <BrandLogo size="lg" showWordmark={false} />
          </div>
          <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
            Menyiapkan ruang kerja KalaFlow...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !workspace) {
    return (
      <MotionConfig reducedMotion="user">
        <AuthView
          isDark={preAuthDark}
          onToggleTheme={() => setPreAuthDark((d) => !d)}
          onAuthenticated={hydrateSession}
        />
      </MotionConfig>
    );
  }

  const drawerTask =
    workspace.tasks.find((t) => t.id === selectedTaskIdForDrawer) ?? null;
  const visibleCategories = workspace.categories.filter((c) => c.isVisible);
  const completedTasksCount = workspace.tasks.filter((t) => t.completed).length;

  const headerTitle =
    activeView === 'settings'
      ? 'Pengaturan'
      : NAV_ITEMS.find((n) => n.id === activeView)?.label ?? 'Hari Ini';

  const initials =
    user.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#080C14] bg-brand-ambient text-neutral-900 dark:text-neutral-100 flex">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-neutral-200/80 dark:border-neutral-800/90 bg-white/95 dark:bg-[#0E131F]/95 backdrop-blur-md sticky top-0 h-screen">
          <div className="h-14 px-5 flex items-center border-b border-neutral-200/80 dark:border-neutral-800/90">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveView('today');
              }}
              className="flex items-center whitespace-nowrap shrink-0"
            >
              <BrandLogo size="md" />
            </a>
          </div>

          <nav aria-label="Navigasi utama" className="flex-1 p-3 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl text-sm flex items-center justify-between gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'font-semibold text-brand-accent'
                      : 'font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/60 hover:text-neutral-900 dark:hover:text-neutral-100'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktopSidebarIndicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-brand-soft"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'focus' && isFocusRunning && (
                    <span className="relative z-10 text-xs font-mono-num text-brand-gradient font-semibold">
                      {formatTimer(focusSecondsLeft)}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Category Quick Shortcuts */}
            <div className="pt-5 mt-5 border-t border-neutral-100 dark:border-neutral-800/80">
              <div className="px-3 mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-400 dark:text-neutral-500">
                  Area Aktivitas
                </span>
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(true)}
                  aria-label="Sesuaikan area aktivitas"
                  className="text-xs text-neutral-500 hover:text-brand-accent inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <FolderCog className="w-3.5 h-3.5" />
                  <span>Sesuaikan</span>
                </button>
              </div>

              <div className="space-y-0.5">
                {visibleCategories.map((cat) => {
                  const count = workspace.tasks.filter(
                    (t) => t.categoryId === cat.id && !t.completed
                  ).length;
                  const isActiveCat =
                    activeView === 'tasks' && tasksCategoryFilter === cat.id;

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleNavigate('tasks', cat.id)}
                      className={`w-full min-h-[38px] px-3 py-1.5 rounded-xl text-sm flex items-center justify-between gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActiveCat
                          ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-medium'
                          : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/40'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${cat.accentHex}18`,
                            color: cat.accentHex,
                          }}
                          aria-hidden="true"
                        >
                          <AreaIcon
                            iconKey={cat.iconKey}
                            categoryId={cat.id}
                            className="w-3 h-3"
                          />
                        </span>
                        <span className="truncate">{cat.name}</span>
                      </span>
                      <span className="text-xs font-mono-num text-neutral-400 dark:text-neutral-500">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>

          {/* Sidebar Footer: Account Profile & Settings */}
          <div className="p-3 border-t border-neutral-200/80 dark:border-neutral-800/90 space-y-2">
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              aria-current={activeView === 'settings' ? 'page' : undefined}
              className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl text-sm flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'settings'
                  ? 'font-semibold text-brand-accent'
                  : 'font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/60 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              {activeView === 'settings' && (
                <motion.span
                  layoutId="desktopSidebarIndicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-brand-soft"
                  aria-hidden="true"
                />
              )}
              <SettingsIcon className="w-4 h-4 shrink-0 relative z-10" />
              <span className="relative z-10">Pengaturan</span>
            </button>

            <div className="px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-900/70 flex items-center gap-2.5">
              <span
                className="w-8 h-8 rounded-lg bg-brand-gradient text-white flex items-center justify-center text-xs font-bold shrink-0"
                aria-hidden="true"
              >
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                  {user.name}
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  {user.role}
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
          {/* Compact Top Bar (52px mobile / 56px desktop) */}
          <header className="sticky top-0 z-30 h-[52px] sm:h-14 px-3 sm:px-6 lg:px-8 border-b border-neutral-200/80 dark:border-neutral-800/90 bg-white/90 dark:bg-[#0E131F]/90 backdrop-blur-md flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="lg:hidden flex items-center whitespace-nowrap shrink-0">
                <BrandLogo size="sm" />
              </span>
              <span className="hidden lg:inline text-sm font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap shrink-0">
                {headerTitle}
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsCommandOpen(true)}
                aria-label="Cari Cepat atau Jalankan Perintah"
                className="min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] px-2 sm:px-3 py-1.5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-neutral-50/80 dark:bg-[#101522] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs text-neutral-600 dark:text-neutral-300 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                <span className="hidden sm:inline">Cari Cepat</span>
                <kbd className="hidden md:inline font-mono-num text-[10px] text-neutral-400 dark:text-neutral-500">
                  ⌘K
                </kbd>
              </button>

              <NotificationCenterPopover
                open={isNotificationOpen}
                onToggleOpen={() => setIsNotificationOpen((prev) => !prev)}
                onClose={() => setIsNotificationOpen(false)}
                dueNotifications={dueNotifications}
                upcomingNotifications={upcomingNotifications}
                categories={workspace.categories}
                notificationsEnabled={workspace.settings.notificationsEnabled}
                permissionState={notificationPermission}
                onRequestPermission={handleRequestNotificationPermission}
                onTestNotification={handleTestNotification}
                onCompleteSource={handleCompleteNotificationSource}
                onSnooze={handleSnoozeNotification}
                onDismiss={handleDismissNotification}
                onDismissAll={handleDismissAllNotifications}
                onFocusTask={(taskId) => {
                  const found = workspace.tasks.find((t) => t.id === taskId);
                  if (found) handleStartFocusOnTask(found);
                }}
                onOpenSettings={() => handleNavigate('settings')}
              />

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => handleNavigate('settings')}
                aria-label="Buka Pengaturan"
                aria-current={activeView === 'settings' ? 'page' : undefined}
                className={`min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  activeView === 'settings'
                    ? 'bg-brand-soft text-brand-accent'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                <SettingsIcon className="w-4 h-4" />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() =>
                  handleUpdateSettings({
                    theme: isDark ? 'light' : 'dark',
                  })
                }
                aria-label={
                  isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'
                }
                className="min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={handlePrimaryNewTaskAction}
                aria-label="Buat tugas baru"
                className="min-w-[36px] min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-brand-gradient bg-brand-gradient-hover text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Tugas Baru</span>
              </motion.button>
            </div>
          </header>

          {/* Main Scrollable Viewport */}
          <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
            <AnimatePresence>
              {notice && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  role="status"
                  className="mb-4 px-4 py-2.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-brand-soft text-xs sm:text-sm font-medium text-brand-accent flex items-center justify-between gap-3"
                >
                  <span>{notice}</span>
                  <button
                    type="button"
                    onClick={() => setNotice(null)}
                    className="text-xs underline cursor-pointer shrink-0"
                  >
                    Tutup
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeView === 'today' && (
                  <DashboardView
                    todayIso={todayIso}
                    currentTimeHHMM={currentTimeHHMM}
                    userName={user.name}
                    dailyTaskGoal={workspace.settings.dailyTaskGoal}
                    defaultReminderMinutes={workspace.settings.defaultReminderMinutes}
                    categories={workspace.categories}
                    tasks={workspace.tasks}
                    habits={workspace.habits}
                    focusSessions={workspace.focusSessions}
                    quickAddRef={quickAddRef}
                    onAddTask={handleAddTask}
                    onToggleTask={handleToggleTask}
                    onSelectTask={(t) => setSelectedTaskIdForDrawer(t.id)}
                    onDeleteTask={handleDeleteTask}
                    onStartFocus={handleStartFocusOnTask}
                    onToggleHabitDate={handleToggleHabitDate}
                    onNavigate={handleNavigate}
                    onOpenCategoryManager={() => setIsCategoryModalOpen(true)}
                  />
                )}

                {activeView === 'tasks' && (
                  <TasksView
                    key={tasksCategoryFilter}
                    todayIso={todayIso}
                    defaultReminderMinutes={workspace.settings.defaultReminderMinutes}
                    categories={workspace.categories}
                    tasks={workspace.tasks}
                    initialCategoryFilter={tasksCategoryFilter}
                    onAddTask={handleAddTask}
                    onToggleTask={handleToggleTask}
                    onUpdateTask={handleUpdateTask}
                    onSelectTask={(t) => setSelectedTaskIdForDrawer(t.id)}
                    onDeleteTask={handleDeleteTask}
                    onStartFocus={handleStartFocusOnTask}
                    onOpenCategoryManager={() => setIsCategoryModalOpen(true)}
                    onClearCompleted={handleClearCompletedTasks}
                  />
                )}

                {activeView === 'habits' && (
                  <HabitsView
                    todayIso={todayIso}
                    categories={workspace.categories}
                    habits={workspace.habits}
                    onAddHabit={handleAddHabit}
                    onUpdateHabit={handleUpdateHabit}
                    onToggleHabitDate={handleToggleHabitDate}
                    onDeleteHabit={handleDeleteHabit}
                  />
                )}

                {activeView === 'focus' && (
                  <FocusModeView
                    todayIso={todayIso}
                    tasks={workspace.tasks}
                    categories={workspace.categories}
                    focusSessions={workspace.focusSessions}
                    selectedTaskId={focusTaskId}
                    presetMinutes={focusPresetMinutes}
                    totalConfiguredSeconds={focusConfiguredSeconds}
                    secondsLeft={focusSecondsLeft}
                    isRunning={isFocusRunning}
                    soundscape={soundscape}
                    pomodoroAutoBreak={workspace.settings.pomodoroAutoBreak}
                    onSelectSoundscape={setSoundscape}
                    onToggleAutoBreak={(enabled) =>
                      handleUpdateSettings({ pomodoroAutoBreak: enabled })
                    }
                    onSelectTaskId={setFocusTaskId}
                    onSelectPreset={(minutes) => {
                      setIsFocusRunning(false);
                      setFocusPresetMinutes(minutes);
                      setFocusConfiguredSeconds(minutes * 60);
                      setFocusSecondsLeft(minutes * 60);
                    }}
                    onSetCustomDuration={handleSetCustomDuration}
                    onAdjustRemainingSeconds={handleAdjustRemainingSeconds}
                    onToggleRun={() => setIsFocusRunning((r) => !r)}
                    onReset={() => {
                      setIsFocusRunning(false);
                      setFocusSecondsLeft(focusConfiguredSeconds);
                    }}
                    onCompleteSession={handleCompleteFocusNow}
                    onToggleTaskComplete={handleToggleTask}
                    onToggleSubtask={handleToggleSubtask}
                    onUpdateFocusSession={handleUpdateFocusSession}
                    onDeleteFocusSession={handleDeleteFocusSession}
                  />
                )}

                {activeView === 'analytics' && (
                  <AnalyticsView
                    todayIso={todayIso}
                    dailyTaskGoal={workspace.settings.dailyTaskGoal}
                    tasks={workspace.tasks}
                    categories={workspace.categories}
                    habits={workspace.habits}
                    focusSessions={workspace.focusSessions}
                    dailyReflections={workspace.dailyReflections ?? {}}
                    onSaveReflection={handleSaveDailyReflection}
                    onSelectTask={(t) => setSelectedTaskIdForDrawer(t.id)}
                  />
                )}

                {activeView === 'settings' && (
                  <SettingsView
                    key={user.id}
                    user={user}
                    settings={workspace.settings}
                    workspace={workspace}
                    completedTasksCount={completedTasksCount}
                    notificationPermission={notificationPermission}
                    onRequestNotificationPermission={handleRequestNotificationPermission}
                    onTestNotification={handleTestNotification}
                    onSaveProfile={handleSaveProfile}
                    onUpdateSettings={handleUpdateSettings}
                    onChangePassword={handleChangePassword}
                    onClearCompletedTasks={handleClearCompletedTasks}
                    onResetStarterData={handleResetStarterData}
                    onLogout={handleLogout}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Mobile Bottom Tab Bar (58px height -> 52+58 = 110px <= 13% of 844px viewport) */}
        <nav
          aria-label="Navigasi seluler"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[58px] bg-white/95 dark:bg-[#0E131F]/95 backdrop-blur-md border-t border-neutral-200/80 dark:border-neutral-800/90 grid grid-cols-5 items-center"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-brand-accent font-semibold'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobileBottomIndicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-brand-gradient"
                    aria-hidden="true"
                  />
                )}
                <Icon className="w-5 h-5" />
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Task Detail / Edit Slide-Over / Bottom Sheet */}
        <TaskDetailDrawer
          task={drawerTask}
          categories={workspace.categories}
          onClose={() => setSelectedTaskIdForDrawer(null)}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
          onStartFocus={handleStartFocusOnTask}
        />

        {/* Category Manager Modal */}
        <CategoryManagerModal
          open={isCategoryModalOpen}
          categories={workspace.categories}
          onClose={() => setIsCategoryModalOpen(false)}
          onAddCategory={handleAddCategory}
          onUpdateCategory={handleUpdateCategory}
          onReorderCategory={handleReorderCategory}
          onToggleVisibility={handleToggleCategoryVisibility}
          onDeleteCustomCategory={handleDeleteCustomCategory}
        />

        {/* Quick Command Palette (Ctrl+K / Cmd+K) */}
        <CommandPaletteModal
          open={isCommandOpen}
          todayIso={todayIso}
          isDark={isDark}
          tasks={workspace.tasks}
          habits={workspace.habits}
          categories={workspace.categories}
          onClose={() => setIsCommandOpen(false)}
          onNavigate={handleNavigate}
          onSelectTask={(t) => setSelectedTaskIdForDrawer(t.id)}
          onStartFocus={handleStartFocusOnTask}
          onOpenCategoryManager={() => setIsCategoryModalOpen(true)}
          onOpenNotifications={() => setIsNotificationOpen(true)}
          onTestNotification={handleTestNotification}
          onToggleTheme={() =>
            handleUpdateSettings({ theme: isDark ? 'light' : 'dark' })
          }
          onFocusQuickAdd={handlePrimaryNewTaskAction}
        />
      </div>
    </MotionConfig>
  );
}
