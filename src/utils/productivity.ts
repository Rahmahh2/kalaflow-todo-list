import type {
  AppState,
  Category,
  CategoryBreakdownItem,
  CategoryIconKey,
  DailyCompletionPoint,
  DailyMoodId,
  DayHistorySnapshot,
  FocusSession,
  Habit,
  PriorityLevel,
  ProductivityHistorySummary,
  ScheduledNotificationItem,
  Task,
  TaskFilterState,
  TaskRecurrence,
  TodayTimelineItem,
  WeekComparisonSummary,
  WeeklyAnalytics,
} from '../types/productivity.ts';

export const MAX_ACTIVE_CATEGORIES = 8;

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

export const RECURRENCE_LABELS: Record<TaskRecurrence, string> = {
  none: 'Sekali',
  daily: 'Setiap Hari',
  weekdays: 'Hari Kerja',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
};

export const MOOD_LABELS: Record<DailyMoodId, string> = {
  focused: 'Fokus Penuh',
  energized: 'Berenergi',
  steady: 'Seimbang',
  tired: 'Perlu Jeda',
};

export const REMINDER_OFFSET_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Tanpa pengingat', value: null },
  { label: 'Tepat waktu', value: 0 },
  { label: '5 mnt sebelumnya', value: 5 },
  { label: '15 mnt sebelumnya', value: 15 },
  { label: '30 mnt sebelumnya', value: 30 },
  { label: '1 jam sebelumnya', value: 60 },
];

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const DAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function getTodayISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidTimeHHMM(value: string | null | undefined): value is string {
  if (!value || typeof value !== 'string') return false;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

export function formatLocalDateTimeKey(date: Date): string {
  const iso = getTodayISODate(date);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${iso}T${hh}:${mm}`;
}

export function parseLocalDateTimeKey(dateIso: string, timeHHMM: string): Date {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

export function parseLocalKeyString(localKey: string): Date | null {
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(localKey.trim());
  if (!match) return null;
  return parseLocalDateTimeKey(match[1], `${match[2]}:${match[3]}`);
}

export function computeTriggerDateTime(
  dateIso: string,
  timeHHMM: string,
  offsetMinutes: number | null | undefined = 0
): Date {
  const due = parseLocalDateTimeKey(dateIso, timeHHMM);
  const safeOffset =
    typeof offsetMinutes === 'number' && Number.isFinite(offsetMinutes)
      ? Math.max(0, Math.round(offsetMinutes))
      : 0;
  return new Date(due.getTime() - safeOffset * 60_000);
}

export function computeSnoozedUntilKey(now: Date, snoozeMinutes: number): string {
  const safeMins = Math.max(1, Math.round(snoozeMinutes));
  const next = new Date(now.getTime() + safeMins * 60_000);
  return formatLocalDateTimeKey(next);
}

export function formatReminderLabelID(offsetMinutes: number | null | undefined): string {
  if (offsetMinutes === null) return 'Tanpa pengingat';
  if (offsetMinutes === undefined || offsetMinutes === 0) return 'Tepat waktu';
  if (offsetMinutes === 60) return '1 jam sblm';
  return `${offsetMinutes}m sblm`;
}

export function parseISODateLocal(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(isoDate: string, days: number): string {
  const dt = parseISODateLocal(isoDate);
  dt.setDate(dt.getDate() + days);
  return getTodayISODate(dt);
}

export function computeNextRecurrenceDate(
  currentDateIso: string,
  recurrence: TaskRecurrence
): string | null {
  if (recurrence === 'none') return null;
  if (recurrence === 'daily') return addDaysISO(currentDateIso, 1);
  if (recurrence === 'weekly') return addDaysISO(currentDateIso, 7);
  if (recurrence === 'weekdays') {
    let cursor = addDaysISO(currentDateIso, 1);
    for (let i = 0; i < 7; i += 1) {
      const day = parseISODateLocal(cursor).getDay();
      if (day >= 1 && day <= 5) return cursor;
      cursor = addDaysISO(cursor, 1);
    }
    return cursor;
  }
  if (recurrence === 'monthly') {
    const dt = parseISODateLocal(currentDateIso);
    const targetDay = dt.getDate();
    const nextMonthIdx = dt.getMonth() + 1;
    const targetYear = dt.getFullYear() + Math.floor(nextMonthIdx / 12);
    const normalizedMonth = nextMonthIdx % 12;
    const lastDayOfTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
    const clampedDay = Math.min(targetDay, lastDayOfTargetMonth);
    return getTodayISODate(new Date(targetYear, normalizedMonth, clampedDay));
  }
  return null;
}

export function createNextRecurringTask(task: Task, todayIso: string): Task | null {
  const recurrence = task.recurrence ?? 'none';
  if (recurrence === 'none') return null;
  const baseDate = task.dueDate && task.dueDate >= todayIso ? task.dueDate : todayIso;
  const nextDueDate = computeNextRecurrenceDate(baseDate, recurrence);
  if (!nextDueDate) return null;

  const stamp = Date.now().toString(36);
  return {
    ...task,
    id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    dueDate: nextDueDate,
    completed: false,
    completedAt: null,
    snoozedUntil: null,
    subtasks: task.subtasks.map((st, idx) => ({
      id: `st-${stamp}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      title: st.title,
      completed: false,
    })),
    createdAt: new Date().toISOString(),
  };
}

export function getLastNDays(todayIso: string, count: number): string[] {
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    result.push(addDaysISO(todayIso, -i));
  }
  return result;
}

export function getNextNDays(todayIso: string, count: number): string[] {
  const result: string[] = [];
  for (let i = 0; i < count; i += 1) {
    result.push(addDaysISO(todayIso, i));
  }
  return result;
}

export function formatShortDateID(isoDate: string | null, todayIso: string): string {
  if (!isoDate) return 'Tanpa jadwal';
  if (isoDate === todayIso) return 'Hari Ini';
  if (isoDate === addDaysISO(todayIso, 1)) return 'Besok';
  if (isoDate === addDaysISO(todayIso, -1)) return 'Kemarin';

  const dt = parseISODateLocal(isoDate);
  return `${dt.getDate()} ${MONTH_SHORT_ID[dt.getMonth()]}`;
}

export function formatDayShortHeaderID(isoDate: string, todayIso: string): {
  dayLabel: string;
  dateLabel: string;
} {
  const dt = parseISODateLocal(isoDate);
  const dateLabel = `${dt.getDate()} ${MONTH_SHORT_ID[dt.getMonth()]}`;
  if (isoDate === todayIso) return { dayLabel: 'Hari Ini', dateLabel };
  if (isoDate === addDaysISO(todayIso, 1)) return { dayLabel: 'Besok', dateLabel };
  return { dayLabel: DAY_SHORT_ID[dt.getDay()], dateLabel };
}

export function formatDayHeaderID(isoDate: string): string {
  const dt = parseISODateLocal(isoDate);
  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const monthNames = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  return `${dayNames[dt.getDay()]}, ${dt.getDate()} ${monthNames[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function isTaskOverdue(task: Task, todayIso: string): boolean {
  if (task.completed || !task.dueDate) return false;
  return task.dueDate < todayIso;
}

export function isTaskDueTodayOrOverdue(task: Task, todayIso: string): boolean {
  if (!task.dueDate) return false;
  if (task.dueDate === todayIso) return true;
  if (!task.completed && task.dueDate < todayIso) return true;
  return false;
}

export function isTaskUpcoming(task: Task, todayIso: string, days: number = 7): boolean {
  if (!task.dueDate || task.completed) return false;
  const maxDate = addDaysISO(todayIso, days);
  return task.dueDate > todayIso && task.dueDate <= maxDate;
}

export function sortTasks(tasks: Task[], todayIso: string): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }

    const aOverdue = isTaskOverdue(a, todayIso);
    const bOverdue = isTaskOverdue(b, todayIso);
    if (aOverdue !== bOverdue) {
      return aOverdue ? -1 : 1;
    }

    const weightDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    if (weightDiff !== 0) {
      return weightDiff;
    }

    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;

    if (isValidTimeHHMM(a.dueTime) && isValidTimeHHMM(b.dueTime)) {
      const timeCmp = a.dueTime.localeCompare(b.dueTime);
      if (timeCmp !== 0) return timeCmp;
    } else if (isValidTimeHHMM(a.dueTime) && !isValidTimeHHMM(b.dueTime)) {
      return -1;
    } else if (!isValidTimeHHMM(a.dueTime) && isValidTimeHHMM(b.dueTime)) {
      return 1;
    }

    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function pickNextFocusRecommendation(tasks: Task[], todayIso: string): Task | null {
  const active = tasks.filter((t) => !t.completed);
  if (active.length === 0) return null;
  const todayOrOverdue = active.filter((t) => isTaskDueTodayOrOverdue(t, todayIso));
  const pool = todayOrOverdue.length > 0 ? todayOrOverdue : active;
  return sortTasks(pool, todayIso)[0] ?? null;
}

export function computeTotalEstimatedMinutes(tasks: Task[]): number {
  return tasks.reduce((sum, task) => {
    if (task.completed) return sum;
    const mins =
      typeof task.estimatedMinutes === 'number' && Number.isFinite(task.estimatedMinutes)
        ? Math.max(0, Math.round(task.estimatedMinutes))
        : 0;
    return sum + mins;
  }, 0);
}

export function formatMinutesCompact(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe === 0) return '0 mnt';
  if (safe < 60) return `${safe} mnt`;
  const hours = Math.floor(safe / 60);
  const rem = safe % 60;
  if (rem === 0) return `${hours} jam`;
  return `${hours}j ${rem}m`;
}

export function getDueScheduledNotifications(
  tasks: Task[],
  habits: Habit[],
  now: Date,
  acknowledgedIds: Set<string>,
  lookbackMinutes: number = 240
): ScheduledNotificationItem[] {
  const todayIso = getTodayISODate(now);
  const nowMs = now.getTime();
  const maxAgeMs = Math.max(5, lookbackMinutes) * 60_000;
  const items: ScheduledNotificationItem[] = [];

  for (const task of tasks) {
    if (task.completed) continue;

    if (task.snoozedUntil) {
      const snoozeDt = parseLocalKeyString(task.snoozedUntil);
      if (snoozeDt) {
        const diffMs = nowMs - snoozeDt.getTime();
        if (diffMs >= 0 && diffMs <= maxAgeMs) {
          const notifId = `task:${task.id}:snooze:${task.snoozedUntil}`;
          if (!acknowledgedIds.has(notifId)) {
            items.push({
              id: notifId,
              sourceType: 'task',
              sourceId: task.id,
              title: task.title,
              subtitle: `Pengingat ditunda · Pukul ${task.snoozedUntil.slice(11, 16)}`,
              categoryId: task.categoryId,
              scheduledDate: task.dueDate ?? todayIso,
              scheduledTime: task.dueTime ?? task.snoozedUntil.slice(11, 16),
              triggerLocalKey: task.snoozedUntil,
              isSnoozed: true,
              minutesUntilDue: 0,
            });
          }
        }
      }
      continue;
    }

    if (!task.dueDate || !isValidTimeHHMM(task.dueTime)) continue;
    if (task.reminderMinutesBefore === null) continue;

    const offset =
      typeof task.reminderMinutesBefore === 'number' && Number.isFinite(task.reminderMinutesBefore)
        ? Math.max(0, Math.round(task.reminderMinutesBefore))
        : 0;
    const dueDt = parseLocalDateTimeKey(task.dueDate, task.dueTime);
    const triggerDt = computeTriggerDateTime(task.dueDate, task.dueTime, offset);
    const diffMs = nowMs - triggerDt.getTime();

    if (diffMs >= 0 && diffMs <= maxAgeMs) {
      const triggerKey = formatLocalDateTimeKey(triggerDt);
      const notifId = `task:${task.id}:${task.dueDate}:${triggerKey}`;
      if (!acknowledgedIds.has(notifId)) {
        const minutesUntilDue = Math.round((dueDt.getTime() - nowMs) / 60_000);
        const subtitle =
          minutesUntilDue > 0
            ? `Jadwal pukul ${task.dueTime} · ${minutesUntilDue} menit lagi`
            : minutesUntilDue === 0
              ? `Tepat pukul ${task.dueTime} · Waktunya dikerjakan`
              : `Jadwal pukul ${task.dueTime} · Terlewat ${Math.abs(minutesUntilDue)} menit`;

        items.push({
          id: notifId,
          sourceType: 'task',
          sourceId: task.id,
          title: task.title,
          subtitle,
          categoryId: task.categoryId,
          scheduledDate: task.dueDate,
          scheduledTime: task.dueTime,
          triggerLocalKey: triggerKey,
          isSnoozed: false,
          minutesUntilDue,
        });
      }
    }
  }

  for (const habit of habits) {
    if (!isHabitScheduledOnDate(habit, todayIso)) continue;
    if (habit.completedDates.includes(todayIso)) continue;

    if (habit.snoozedUntil) {
      const snoozeDt = parseLocalKeyString(habit.snoozedUntil);
      if (snoozeDt) {
        const diffMs = nowMs - snoozeDt.getTime();
        if (diffMs >= 0 && diffMs <= maxAgeMs) {
          const notifId = `habit:${habit.id}:snooze:${habit.snoozedUntil}`;
          if (!acknowledgedIds.has(notifId)) {
            items.push({
              id: notifId,
              sourceType: 'habit',
              sourceId: habit.id,
              title: habit.title,
              subtitle: `Pengingat kebiasaan ditunda · Pukul ${habit.snoozedUntil.slice(11, 16)}`,
              categoryId: habit.categoryId,
              scheduledDate: todayIso,
              scheduledTime: habit.reminderTime ?? habit.snoozedUntil.slice(11, 16),
              triggerLocalKey: habit.snoozedUntil,
              isSnoozed: true,
              minutesUntilDue: 0,
            });
          }
        }
      }
      continue;
    }

    if (!isValidTimeHHMM(habit.reminderTime)) continue;
    const dueDt = parseLocalDateTimeKey(todayIso, habit.reminderTime);
    const diffMs = nowMs - dueDt.getTime();
    if (diffMs >= 0 && diffMs <= maxAgeMs) {
      const triggerKey = formatLocalDateTimeKey(dueDt);
      const notifId = `habit:${habit.id}:${todayIso}:${habit.reminderTime}`;
      if (!acknowledgedIds.has(notifId)) {
        const minsAgo = Math.round(diffMs / 60_000);
        items.push({
          id: notifId,
          sourceType: 'habit',
          sourceId: habit.id,
          title: habit.title,
          subtitle:
            minsAgo === 0
              ? `Rutinitas pukul ${habit.reminderTime} · Jaga streak Anda`
              : `Rutinitas pukul ${habit.reminderTime} · ${minsAgo} menit lalu`,
          categoryId: habit.categoryId,
          scheduledDate: todayIso,
          scheduledTime: habit.reminderTime,
          triggerLocalKey: triggerKey,
          isSnoozed: false,
          minutesUntilDue: -minsAgo,
        });
      }
    }
  }

  return items.sort((a, b) => b.triggerLocalKey.localeCompare(a.triggerLocalKey));
}

export function getUpcomingTodayNotifications(
  tasks: Task[],
  habits: Habit[],
  now: Date
): ScheduledNotificationItem[] {
  const todayIso = getTodayISODate(now);
  const nowMs = now.getTime();
  const upcoming: ScheduledNotificationItem[] = [];

  for (const task of tasks) {
    if (task.completed) continue;
    if (task.snoozedUntil) {
      const snoozeDt = parseLocalKeyString(task.snoozedUntil);
      if (snoozeDt && snoozeDt.getTime() > nowMs) {
        const mins = Math.max(1, Math.round((snoozeDt.getTime() - nowMs) / 60_000));
        upcoming.push({
          id: `upcoming-task-${task.id}`,
          sourceType: 'task',
          sourceId: task.id,
          title: task.title,
          subtitle: `Ditunda hingga pukul ${task.snoozedUntil.slice(11, 16)}`,
          categoryId: task.categoryId,
          scheduledDate: task.dueDate ?? todayIso,
          scheduledTime: task.snoozedUntil.slice(11, 16),
          triggerLocalKey: task.snoozedUntil,
          isSnoozed: true,
          minutesUntilDue: mins,
        });
      }
      continue;
    }

    if (task.dueDate !== todayIso || !isValidTimeHHMM(task.dueTime)) continue;
    if (task.reminderMinutesBefore === null) continue;
    const offset =
      typeof task.reminderMinutesBefore === 'number' ? task.reminderMinutesBefore : 0;
    const triggerDt = computeTriggerDateTime(task.dueDate, task.dueTime, offset);
    if (triggerDt.getTime() > nowMs) {
      const dueDt = parseLocalDateTimeKey(task.dueDate, task.dueTime);
      upcoming.push({
        id: `upcoming-task-${task.id}`,
        sourceType: 'task',
        sourceId: task.id,
        title: task.title,
        subtitle:
          offset > 0
            ? `Pukul ${task.dueTime} (ingat ${offset}m sebelumnya)`
            : `Pukul ${task.dueTime} (tepat waktu)`,
        categoryId: task.categoryId,
        scheduledDate: task.dueDate,
        scheduledTime: task.dueTime,
        triggerLocalKey: formatLocalDateTimeKey(triggerDt),
        isSnoozed: false,
        minutesUntilDue: Math.max(1, Math.round((dueDt.getTime() - nowMs) / 60_000)),
      });
    }
  }

  for (const habit of habits) {
    if (!isHabitScheduledOnDate(habit, todayIso)) continue;
    if (habit.completedDates.includes(todayIso)) continue;
    if (!isValidTimeHHMM(habit.reminderTime)) continue;
    const dueDt = parseLocalDateTimeKey(todayIso, habit.reminderTime);
    if (dueDt.getTime() > nowMs) {
      upcoming.push({
        id: `upcoming-habit-${habit.id}`,
        sourceType: 'habit',
        sourceId: habit.id,
        title: habit.title,
        subtitle: `Kebiasaan rutin · Pukul ${habit.reminderTime}`,
        categoryId: habit.categoryId,
        scheduledDate: todayIso,
        scheduledTime: habit.reminderTime,
        triggerLocalKey: formatLocalDateTimeKey(dueDt),
        isSnoozed: false,
        minutesUntilDue: Math.max(1, Math.round((dueDt.getTime() - nowMs) / 60_000)),
      });
    }
  }

  return upcoming.sort((a, b) => a.triggerLocalKey.localeCompare(b.triggerLocalKey));
}

export function getTodayTimelineItems(
  tasks: Task[],
  habits: Habit[],
  todayIso: string
): TodayTimelineItem[] {
  const timeline: TodayTimelineItem[] = [];

  for (const task of tasks) {
    if (task.dueDate === todayIso && isValidTimeHHMM(task.dueTime)) {
      timeline.push({
        id: `tl-task-${task.id}`,
        sourceType: 'task',
        sourceId: task.id,
        title: task.title,
        time: task.dueTime,
        categoryId: task.categoryId,
        priority: task.priority,
        completed: task.completed,
        estimatedMinutes: task.estimatedMinutes,
        reminderMinutesBefore: task.reminderMinutesBefore,
      });
    }
  }

  for (const habit of habits) {
    if (isHabitScheduledOnDate(habit, todayIso) && isValidTimeHHMM(habit.reminderTime)) {
      timeline.push({
        id: `tl-habit-${habit.id}`,
        sourceType: 'habit',
        sourceId: habit.id,
        title: habit.title,
        time: habit.reminderTime,
        categoryId: habit.categoryId,
        completed: habit.completedDates.includes(todayIso),
      });
    }
  }

  return timeline.sort((a, b) => {
    const t = a.time.localeCompare(b.time);
    if (t !== 0) return t;
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return a.title.localeCompare(b.title);
  });
}

export function filterTasks(
  tasks: Task[],
  filters: TaskFilterState,
  todayIso: string
): Task[] {
  const query = filters.search.trim().toLowerCase();

  const matched = tasks.filter((task) => {
    if (filters.status === 'active' && task.completed) return false;
    if (filters.status === 'completed' && !task.completed) return false;

    if (filters.categoryId !== 'all' && task.categoryId !== filters.categoryId) {
      return false;
    }

    if (filters.priority !== 'all' && task.priority !== filters.priority) {
      return false;
    }

    if (filters.scope === 'today' && !isTaskDueTodayOrOverdue(task, todayIso)) {
      return false;
    }
    if (filters.scope === 'upcoming' && !isTaskUpcoming(task, todayIso, 7)) {
      return false;
    }

    if (query) {
      const inTitle = task.title.toLowerCase().includes(query);
      const inNotes = task.notes.toLowerCase().includes(query);
      const inSubtasks = task.subtasks.some((st) => st.title.toLowerCase().includes(query));
      if (!inTitle && !inNotes && !inSubtasks) return false;
    }

    return true;
  });

  if (filters.sortBy === 'newest') {
    return [...matched].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  if (filters.sortBy === 'dueDate') {
    return [...matched].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      if (isValidTimeHHMM(a.dueTime) && isValidTimeHHMM(b.dueTime)) {
        const timeCmp = a.dueTime.localeCompare(b.dueTime);
        if (timeCmp !== 0) return timeCmp;
      } else if (isValidTimeHHMM(a.dueTime) && !isValidTimeHHMM(b.dueTime)) {
        return -1;
      } else if (!isValidTimeHHMM(a.dueTime) && isValidTimeHHMM(b.dueTime)) {
        return 1;
      }
      return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    });
  }

  return sortTasks(matched, todayIso);
}

export function validateTaskTitle(title: string): string | null {
  const trimmed = title.trim();
  if (!trimmed) return 'Judul tugas tidak boleh kosong.';
  if (trimmed.length > 140) return 'Judul tugas maksimal 140 karakter.';
  return null;
}

export function canAddCustomCategory(categories: Category[]): { ok: boolean; reason?: string } {
  const activeCount = categories.filter((c) => c.isVisible).length;
  if (activeCount >= MAX_ACTIVE_CATEGORIES) {
    return {
      ok: false,
      reason: `Maksimal ${MAX_ACTIVE_CATEGORIES} area aktif agar tampilan tetap rapi.`,
    };
  }
  return { ok: true };
}

export function validateCategoryName(
  name: string,
  categories: Category[],
  excludeCategoryId?: string
): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Nama area aktivitas tidak boleh kosong.';
  if (trimmed.length > 24) return 'Nama area maksimal 24 karakter.';
  const duplicate = categories.some(
    (c) =>
      c.id !== excludeCategoryId &&
      c.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (duplicate) return 'Area dengan nama tersebut sudah ada.';
  return null;
}

export function clampWeeklyTarget(target: number): number {
  if (!Number.isFinite(target)) return 5;
  return Math.min(30, Math.max(1, Math.round(target)));
}

export function reorderCategory(
  categories: Category[],
  categoryId: string,
  direction: 'up' | 'down'
): Category[] {
  const idx = categories.findIndex((c) => c.id === categoryId);
  if (idx === -1) return categories;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= categories.length) return categories;
  const copy = [...categories];
  const temp = copy[idx];
  copy[idx] = copy[swapIdx];
  copy[swapIdx] = temp;
  return copy;
}

export function resolveDefaultCategoryIcon(category: Pick<Category, 'id' | 'iconKey'>): CategoryIconKey {
  if (category.iconKey) return category.iconKey;
  if (category.id === 'personal') return 'user';
  if (category.id === 'akademik') return 'graduation';
  if (category.id === 'pekerjaan') return 'briefcase';
  return 'sparkles';
}

export function validateHabitTitle(title: string): string | null {
  const trimmed = title.trim();
  if (!trimmed) return 'Nama kebiasaan tidak boleh kosong.';
  if (trimmed.length > 100) return 'Nama kebiasaan maksimal 100 karakter.';
  return null;
}

export function clampFocusMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 25;
  return Math.min(180, Math.max(1, Math.round(minutes)));
}

export function isHabitScheduledOnDate(habit: Habit, isoDate: string): boolean {
  const day = parseISODateLocal(isoDate).getDay(); // 0=Sun..6=Sat
  if (habit.schedule === 'daily') return true;
  if (habit.schedule === 'weekdays') return day >= 1 && day <= 5;
  if (habit.schedule === 'weekends') return day === 0 || day === 6;
  return true;
}

export function calculateHabitStreak(
  habit: Habit,
  todayIso: string
): { current: number; best: number } {
  const completedSet = new Set(habit.completedDates);

  let current = 0;
  let cursor = todayIso;

  if (isHabitScheduledOnDate(habit, cursor) && !completedSet.has(cursor)) {
    cursor = addDaysISO(cursor, -1);
  }

  for (let i = 0; i < 365; i += 1) {
    if (isHabitScheduledOnDate(habit, cursor)) {
      if (completedSet.has(cursor)) {
        current += 1;
      } else {
        break;
      }
    }
    cursor = addDaysISO(cursor, -1);
  }

  let best = 0;
  let running = 0;
  const startWindow = addDaysISO(todayIso, -180);
  for (let i = 0; i <= 180; i += 1) {
    const d = addDaysISO(startWindow, i);
    if (isHabitScheduledOnDate(habit, d)) {
      if (completedSet.has(d)) {
        running += 1;
        if (running > best) best = running;
      } else {
        running = 0;
      }
    }
  }

  return { current, best: Math.max(best, current) };
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function computeAreaActivityBreakdown(
  categories: Category[],
  tasks: Task[],
  habits: Habit[],
  focusSessions: FocusSession[],
  todayIso: string
): CategoryBreakdownItem[] {
  const last7Days = getLastNDays(todayIso, 7);
  const weekStart = last7Days[0];
  const taskCategoryById = new Map(tasks.map((t) => [t.id, t.categoryId]));
  const visibleCategories = categories.filter((c) => c.isVisible);

  return visibleCategories.map((cat) => {
    const catTasks = tasks.filter((t) => t.categoryId === cat.id);
    const activeCount = catTasks.filter((t) => !t.completed).length;
    const completedCount = catTasks.filter((t) => t.completed).length;
    const completedThisWeek = catTasks.filter(
      (t) =>
        t.completed &&
        t.completedAt &&
        t.completedAt.slice(0, 10) >= weekStart &&
        t.completedAt.slice(0, 10) <= todayIso
    ).length;

    const weeklyTarget = clampWeeklyTarget(cat.weeklyTarget ?? 5);
    const targetProgressRatio = Math.min(1, completedThisWeek / weeklyTarget);

    const focusMinutesWeek = focusSessions
      .filter((s) => {
        const dateKey = s.completedAt.slice(0, 10);
        if (dateKey < weekStart || dateKey > todayIso) return false;
        if (!s.taskId) return false;
        return taskCategoryById.get(s.taskId) === cat.id;
      })
      .reduce((sum, s) => sum + s.durationMinutes, 0);

    const activeHabitsCount = habits.filter((h) => h.categoryId === cat.id).length;

    return {
      categoryId: cat.id,
      name: cat.name,
      accentHex: cat.accentHex,
      iconKey: resolveDefaultCategoryIcon(cat),
      activeCount,
      completedCount,
      completedThisWeek,
      weeklyTarget,
      targetProgressRatio,
      focusMinutesWeek,
      activeHabitsCount,
      totalCount: catTasks.length,
    };
  });
}

export function computeWeeklyAnalytics(
  tasks: Task[],
  categories: Category[],
  habits: Habit[],
  focusSessions: FocusSession[],
  todayIso: string
): WeeklyAnalytics {
  const last7Days = getLastNDays(todayIso, 7);

  let scheduledHabitSlots = 0;
  let completedHabitSlots = 0;

  const dailyPoints: DailyCompletionPoint[] = last7Days.map((dateIso) => {
    const dt = parseISODateLocal(dateIso);
    const label = DAY_SHORT_ID[dt.getDay()];

    const tasksCompleted = tasks.filter(
      (t) => t.completed && t.completedAt && t.completedAt.slice(0, 10) === dateIso
    ).length;

    let habitsCompleted = 0;
    for (const habit of habits) {
      if (isHabitScheduledOnDate(habit, dateIso)) {
        scheduledHabitSlots += 1;
        if (habit.completedDates.includes(dateIso)) {
          habitsCompleted += 1;
          completedHabitSlots += 1;
        }
      }
    }

    const focusMinutes = focusSessions
      .filter((s) => s.completedAt.slice(0, 10) === dateIso)
      .reduce((sum, s) => sum + s.durationMinutes, 0);

    return {
      date: dateIso,
      label,
      tasksCompleted,
      habitsCompleted,
      focusMinutes,
    };
  });

  const categoryBreakdown = computeAreaActivityBreakdown(
    categories,
    tasks,
    habits,
    focusSessions,
    todayIso
  );

  const totalTasksCompletedWeek = dailyPoints.reduce((sum, p) => sum + p.tasksCompleted, 0);
  const totalFocusMinutesWeek = dailyPoints.reduce((sum, p) => sum + p.focusMinutes, 0);
  const weekStart = last7Days[0];
  const totalFocusSessionsWeek = focusSessions.filter(
    (s) => s.completedAt.slice(0, 10) >= weekStart && s.completedAt.slice(0, 10) <= todayIso
  ).length;

  const habitConsistencyPercent =
    scheduledHabitSlots > 0
      ? Math.round((completedHabitSlots / scheduledHabitSlots) * 100)
      : 0;

  return {
    dailyPoints,
    categoryBreakdown,
    totalTasksCompletedWeek,
    habitConsistencyPercent,
    totalFocusMinutesWeek,
    totalFocusSessionsWeek,
  };
}

export function computeExtendedDailyPoints(
  todayIso: string,
  daysCount: number,
  tasks: Task[],
  habits: Habit[],
  focusSessions: FocusSession[]
): DailyCompletionPoint[] {
  const safeCount = Math.min(30, Math.max(1, Math.round(daysCount)));
  const dates = getLastNDays(todayIso, safeCount);
  return dates.map((dateIso) => {
    const dt = parseISODateLocal(dateIso);
    const label = `${DAY_SHORT_ID[dt.getDay()]} ${dt.getDate()}`;

    const tasksCompleted = tasks.filter(
      (t) => t.completed && t.completedAt && t.completedAt.slice(0, 10) === dateIso
    ).length;

    const habitsCompleted = habits.filter(
      (h) => isHabitScheduledOnDate(h, dateIso) && h.completedDates.includes(dateIso)
    ).length;

    const focusMinutes = focusSessions
      .filter((s) => s.completedAt.slice(0, 10) === dateIso)
      .reduce((sum, s) => sum + s.durationMinutes, 0);

    return {
      date: dateIso,
      label,
      tasksCompleted,
      habitsCompleted,
      focusMinutes,
    };
  });
}

export function computeDayProductivitySnapshot(
  dateIso: string,
  tasks: Task[],
  habits: Habit[],
  focusSessions: FocusSession[],
  dailyTaskGoal: number,
  todayIso: string
): DayHistorySnapshot {
  const dt = parseISODateLocal(dateIso);
  const shortLabel = DAY_SHORT_ID[dt.getDay()];
  const dayNumber = dt.getDate();

  const completedTasks = tasks.filter(
    (t) => t.completed && t.completedAt && t.completedAt.slice(0, 10) === dateIso
  );
  const scheduledTasks = tasks.filter((t) => t.dueDate === dateIso);
  const scheduledHabits = habits.filter((h) => isHabitScheduledOnDate(h, dateIso));
  const completedHabits = scheduledHabits.filter((h) =>
    h.completedDates.includes(dateIso)
  );
  const dayFocusSessions = focusSessions.filter(
    (s) => s.completedAt.slice(0, 10) === dateIso
  );
  const focusMinutes = dayFocusSessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );

  const safeGoal = Math.max(1, Math.round(dailyTaskGoal));
  const taskRatio = Math.min(1, completedTasks.length / safeGoal);
  const habitRatio =
    scheduledHabits.length > 0
      ? Math.min(1, completedHabits.length / scheduledHabits.length)
      : 0;
  const focusRatio = Math.min(1, focusMinutes / 50);

  let weightSum = 0.5 + 0.2;
  let weightedScore = taskRatio * 50 + focusRatio * 20;
  if (scheduledHabits.length > 0) {
    weightSum += 0.3;
    weightedScore += habitRatio * 30;
  }

  const hasAnyCompletion =
    completedTasks.length > 0 ||
    completedHabits.length > 0 ||
    focusMinutes > 0;
  const productivityScore = hasAnyCompletion
    ? Math.min(100, Math.round((weightedScore / weightSum) * 1))
    : 0;

  let intensityLevel: 0 | 1 | 2 | 3 | 4 = 0;
  if (productivityScore >= 80) intensityLevel = 4;
  else if (productivityScore >= 55) intensityLevel = 3;
  else if (productivityScore >= 30) intensityLevel = 2;
  else if (hasAnyCompletion) intensityLevel = 1;

  return {
    date: dateIso,
    shortLabel,
    dayNumber,
    isToday: dateIso === todayIso,
    isPast: dateIso < todayIso,
    isFuture: dateIso > todayIso,
    completedTasks,
    scheduledTasks,
    completedHabits,
    scheduledHabits,
    focusSessions: dayFocusSessions,
    focusMinutes,
    productivityScore,
    intensityLevel,
  };
}

export function computeProductivityHistorySummary(
  todayIso: string,
  daysBack: number,
  daysForward: number,
  tasks: Task[],
  habits: Habit[],
  focusSessions: FocusSession[],
  dailyTaskGoal: number
): ProductivityHistorySummary {
  const safeBack = Math.max(7, Math.round(daysBack));
  const safeForward = Math.max(0, Math.round(daysForward));
  const totalDays = safeBack + 1 + safeForward;
  const startDate = addDaysISO(todayIso, -safeBack);

  const days: DayHistorySnapshot[] = [];
  for (let i = 0; i < totalDays; i += 1) {
    const dateIso = addDaysISO(startDate, i);
    days.push(
      computeDayProductivitySnapshot(
        dateIso,
        tasks,
        habits,
        focusSessions,
        dailyTaskGoal,
        todayIso
      )
    );
  }

  const byDate = new Map(days.map((d) => [d.date, d]));

  // Productive streak: consecutive days ending today (or yesterday if today has 0 activity yet)
  let productiveStreakDays = 0;
  let cursor = todayIso;
  const todaySnap =
    byDate.get(todayIso) ??
    computeDayProductivitySnapshot(todayIso, tasks, habits, focusSessions, dailyTaskGoal, todayIso);
  if (todaySnap.intensityLevel === 0) {
    cursor = addDaysISO(todayIso, -1);
  }
  for (let i = 0; i < 120; i += 1) {
    const snap =
      byDate.get(cursor) ??
      computeDayProductivitySnapshot(cursor, tasks, habits, focusSessions, dailyTaskGoal, todayIso);
    if (snap.intensityLevel > 0) {
      productiveStreakDays += 1;
      cursor = addDaysISO(cursor, -1);
    } else {
      break;
    }
  }

  // Best past/today day inside the inspected window
  const pastAndToday = days.filter((d) => !d.isFuture && d.intensityLevel > 0);
  let bestDay: DayHistorySnapshot | null = null;
  for (const d of pastAndToday) {
    if (
      !bestDay ||
      d.productivityScore > bestDay.productivityScore ||
      (d.productivityScore === bestDay.productivityScore &&
        d.completedTasks.length + d.focusMinutes >
          bestDay.completedTasks.length + bestDay.focusMinutes)
    ) {
      bestDay = d;
    }
  }

  // Week-over-week comparison: [today-6..today] vs [today-13..today-7]
  const calcWindowStats = (endDateIso: string) => {
    let tasksCompleted = 0;
    let focusMinutes = 0;
    let scheduledHabitsTotal = 0;
    let completedHabitsTotal = 0;
    const dates = getLastNDays(endDateIso, 7);
    for (const dIso of dates) {
      const snap =
        byDate.get(dIso) ??
        computeDayProductivitySnapshot(dIso, tasks, habits, focusSessions, dailyTaskGoal, todayIso);
      tasksCompleted += snap.completedTasks.length;
      focusMinutes += snap.focusMinutes;
      scheduledHabitsTotal += snap.scheduledHabits.length;
      completedHabitsTotal += snap.completedHabits.length;
    }
    const habitRate =
      scheduledHabitsTotal > 0
        ? Math.round((completedHabitsTotal / scheduledHabitsTotal) * 100)
        : 0;
    return { tasksCompleted, focusMinutes, habitRate };
  };

  const currentWeek = calcWindowStats(todayIso);
  const previousWeek = calcWindowStats(addDaysISO(todayIso, -7));

  const weekComparison: WeekComparisonSummary = {
    tasksCurrent: currentWeek.tasksCompleted,
    tasksPrevious: previousWeek.tasksCompleted,
    tasksDelta: currentWeek.tasksCompleted - previousWeek.tasksCompleted,
    focusMinutesCurrent: currentWeek.focusMinutes,
    focusMinutesPrevious: previousWeek.focusMinutes,
    focusMinutesDelta: currentWeek.focusMinutes - previousWeek.focusMinutes,
    habitRateCurrent: currentWeek.habitRate,
    habitRatePrevious: previousWeek.habitRate,
    habitRateDelta: currentWeek.habitRate - previousWeek.habitRate,
  };

  return {
    days,
    productiveStreakDays,
    bestDay,
    weekComparison,
  };
}

export function createInitialSeedData(todayIso: string = getTodayISODate()): AppState {
  const yesterday = addDaysISO(todayIso, -1);
  const twoDaysAgo = addDaysISO(todayIso, -2);
  const threeDaysAgo = addDaysISO(todayIso, -3);
  const fourDaysAgo = addDaysISO(todayIso, -4);
  const tomorrow = addDaysISO(todayIso, 1);
  const inThreeDays = addDaysISO(todayIso, 3);

  const categories: Category[] = [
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
  ];

  const tasks: Task[] = [
    {
      id: 'task-1',
      title: 'Finalisasi slide presentasi sprint produk',
      notes: 'Pastikan grafik progres mingguan dan ringkasan target kuartal ini sudah diperbarui sebelum rapat pukul 14.00.',
      categoryId: 'pekerjaan',
      priority: 'high',
      dueDate: todayIso,
      dueTime: '14:00',
      reminderMinutesBefore: 15,
      recurrence: 'weekly',
      estimatedMinutes: 45,
      completed: false,
      completedAt: null,
      subtasks: [
        { id: 'st-1', title: 'Perbarui angka KPI di slide 4', completed: true },
        { id: 'st-2', title: 'Tambahkan ringkasan umpan balik pengguna', completed: false },
        { id: 'st-3', title: 'Latihan alur presentasi 10 menit', completed: false },
      ],
      createdAt: `${twoDaysAgo}T09:00:00.000Z`,
    },
    {
      id: 'task-2',
      title: 'Revisi Bab 3 metodologi penelitian',
      notes: 'Fokus pada perbaikan diagram alur pengumpulan data sesuai catatan dosen pembimbing.',
      categoryId: 'akademik',
      priority: 'high',
      dueDate: todayIso,
      dueTime: '16:30',
      reminderMinutesBefore: 15,
      recurrence: 'none',
      estimatedMinutes: 50,
      completed: false,
      completedAt: null,
      subtasks: [
        { id: 'st-4', title: 'Rapikan kutipan daftar pustaka', completed: true },
        { id: 'st-5', title: 'Cek ulang instrumen kuesioner', completed: false },
      ],
      createdAt: `${yesterday}T10:30:00.000Z`,
    },
    {
      id: 'task-3',
      title: 'Bayar tagihan internet & catat anggaran bulanan',
      notes: 'Simpan bukti transfer dan perbarui catatan pengeluaran rumah tangga.',
      categoryId: 'personal',
      priority: 'medium',
      dueDate: todayIso,
      dueTime: '19:30',
      reminderMinutesBefore: 5,
      recurrence: 'monthly',
      estimatedMinutes: 20,
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${todayIso}T07:15:00.000Z`,
    },
    {
      id: 'task-4',
      title: 'Kirim ringkasan catatan rapat klien',
      notes: 'Kirim via email ke seluruh tim sebelum sore.',
      categoryId: 'pekerjaan',
      priority: 'medium',
      dueDate: todayIso,
      dueTime: '10:30',
      reminderMinutesBefore: 0,
      recurrence: 'none',
      estimatedMinutes: 25,
      completed: true,
      completedAt: todayIso,
      subtasks: [],
      createdAt: `${yesterday}T14:00:00.000Z`,
    },
    {
      id: 'task-5',
      title: 'Baca 2 jurnal referensi untuk seminar pekan depan',
      notes: 'Tandai poin penting untuk bahan diskusi kelas.',
      categoryId: 'akademik',
      priority: 'medium',
      dueDate: tomorrow,
      dueTime: '09:00',
      reminderMinutesBefore: 15,
      recurrence: 'none',
      estimatedMinutes: 40,
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${yesterday}T16:00:00.000Z`,
    },
    {
      id: 'task-6',
      title: 'Siapkan perlengkapan lari pagi & botol minum',
      notes: '',
      categoryId: 'personal',
      priority: 'low',
      dueDate: inThreeDays,
      dueTime: '20:30',
      reminderMinutesBefore: 30,
      recurrence: 'none',
      estimatedMinutes: 15,
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${twoDaysAgo}T19:00:00.000Z`,
    },
    {
      id: 'task-7',
      title: 'Review rancangan database modul autentikasi',
      notes: 'Sudah dicek bersama tim backend.',
      categoryId: 'pekerjaan',
      priority: 'high',
      dueDate: yesterday,
      dueTime: '11:00',
      reminderMinutesBefore: 15,
      recurrence: 'none',
      estimatedMinutes: 25,
      completed: true,
      completedAt: yesterday,
      subtasks: [],
      createdAt: `${threeDaysAgo}T08:00:00.000Z`,
    },
    {
      id: 'task-8',
      title: 'Rangkum materi kuliah Sistem Terdistribusi',
      notes: 'Ringkasan bab konsensus.',
      categoryId: 'akademik',
      priority: 'medium',
      dueDate: twoDaysAgo,
      dueTime: '15:00',
      reminderMinutesBefore: 15,
      recurrence: 'none',
      estimatedMinutes: 45,
      completed: true,
      completedAt: twoDaysAgo,
      subtasks: [],
      createdAt: `${fourDaysAgo}T11:00:00.000Z`,
    },
    {
      id: 'task-9',
      title: 'Rapikan meja kerja dan arsip dokumen',
      notes: '',
      categoryId: 'personal',
      priority: 'low',
      dueDate: threeDaysAgo,
      dueTime: '17:00',
      reminderMinutesBefore: 0,
      recurrence: 'weekly',
      estimatedMinutes: 20,
      completed: true,
      completedAt: threeDaysAgo,
      subtasks: [],
      createdAt: `${fourDaysAgo}T15:00:00.000Z`,
    },
  ];

  const habits: Habit[] = [
    {
      id: 'habit-1',
      title: 'Olahraga ringan 20 menit',
      categoryId: 'personal',
      schedule: 'daily',
      reminderTime: '06:30',
      completedDates: [fourDaysAgo, threeDaysAgo, twoDaysAgo, yesterday],
      createdAt: `${fourDaysAgo}T06:00:00.000Z`,
    },
    {
      id: 'habit-2',
      title: 'Membaca buku atau jurnal 25 menit',
      categoryId: 'akademik',
      schedule: 'daily',
      reminderTime: '20:00',
      completedDates: [threeDaysAgo, twoDaysAgo, yesterday, todayIso],
      createdAt: `${fourDaysAgo}T06:00:00.000Z`,
    },
    {
      id: 'habit-3',
      title: 'Zero Inbox & rapikan prioritas esok hari',
      categoryId: 'pekerjaan',
      schedule: 'weekdays',
      reminderTime: '17:00',
      completedDates: [threeDaysAgo, twoDaysAgo, yesterday].filter((d) => {
        const day = parseISODateLocal(d).getDay();
        return day >= 1 && day <= 5;
      }),
      createdAt: `${fourDaysAgo}T06:00:00.000Z`,
    },
    {
      id: 'habit-4',
      title: 'Minum air putih minimal 2 liter',
      categoryId: 'personal',
      schedule: 'daily',
      reminderTime: '09:00',
      completedDates: [fourDaysAgo, threeDaysAgo, twoDaysAgo, yesterday, todayIso],
      createdAt: `${fourDaysAgo}T06:00:00.000Z`,
    },
  ];

  const focusSessions: FocusSession[] = [
    {
      id: 'focus-1',
      taskId: 'task-7',
      taskTitle: 'Review rancangan database modul autentikasi',
      durationMinutes: 25,
      completedAt: yesterday,
    },
    {
      id: 'focus-2',
      taskId: 'task-8',
      taskTitle: 'Rangkum materi kuliah Sistem Terdistribusi',
      durationMinutes: 45,
      completedAt: twoDaysAgo,
    },
    {
      id: 'focus-3',
      taskId: 'task-4',
      taskTitle: 'Kirim ringkasan catatan rapat klien',
      durationMinutes: 25,
      completedAt: todayIso,
    },
  ];

  return {
    categories,
    tasks,
    habits,
    focusSessions,
    theme: 'light',
  };
}
