import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysISO,
  calculateHabitStreak,
  canAddCustomCategory,
  clampFocusMinutes,
  clampWeeklyTarget,
  computeAreaActivityBreakdown,
  computeNextRecurrenceDate,
  computeSnoozedUntilKey,
  computeTotalEstimatedMinutes,
  computeTriggerDateTime,
  computeWeeklyAnalytics,
  createInitialSeedData,
  createNextRecurringTask,
  filterTasks,
  formatMinutesCompact,
  formatTimer,
  getDueScheduledNotifications,
  getTodayTimelineItems,
  getUpcomingTodayNotifications,
  isTaskDueTodayOrOverdue,
  isTaskOverdue,
  MAX_ACTIVE_CATEGORIES,
  pickNextFocusRecommendation,
  reorderCategory,
  sortTasks,
  validateCategoryName,
  validateHabitTitle,
  validateTaskTitle,
} from './productivity';
import { Category, Habit, Task } from '../types/productivity';

const TODAY = '2026-12-02';

test('validateTaskTitle rejects empty and over-length titles', () => {
  assert.ok(validateTaskTitle('   ') !== null);
  assert.ok(validateTaskTitle('a'.repeat(141)) !== null);
  assert.equal(validateTaskTitle('Selesaikan laporan'), null);
});

test('isTaskOverdue detects unfinished past tasks only', () => {
  const baseTask: Task = {
    id: '1',
    title: 'Tugas uji',
    notes: '',
    categoryId: 'personal',
    priority: 'medium',
    dueDate: addDaysISO(TODAY, -1),
    completed: false,
    completedAt: null,
    subtasks: [],
    createdAt: `${TODAY}T08:00:00.000Z`,
  };

  assert.equal(isTaskOverdue(baseTask, TODAY), true);
  assert.equal(isTaskOverdue({ ...baseTask, completed: true }, TODAY), false);
  assert.equal(isTaskOverdue({ ...baseTask, dueDate: TODAY }, TODAY), false);
  assert.equal(isTaskDueTodayOrOverdue(baseTask, TODAY), true);
});

test('sortTasks orders incomplete high-priority and overdue tasks first', () => {
  const tasks: Task[] = [
    {
      id: 'completed-high',
      title: 'Sudah selesai',
      notes: '',
      categoryId: 'pekerjaan',
      priority: 'high',
      dueDate: TODAY,
      completed: true,
      completedAt: TODAY,
      subtasks: [],
      createdAt: `${TODAY}T08:00:00.000Z`,
    },
    {
      id: 'low-today',
      title: 'Prioritas rendah',
      notes: '',
      categoryId: 'personal',
      priority: 'low',
      dueDate: TODAY,
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${TODAY}T08:00:00.000Z`,
    },
    {
      id: 'high-today',
      title: 'Prioritas tinggi',
      notes: '',
      categoryId: 'akademik',
      priority: 'high',
      dueDate: TODAY,
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${TODAY}T08:00:00.000Z`,
    },
  ];

  const sorted = sortTasks(tasks, TODAY);
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['high-today', 'low-today', 'completed-high']
  );
});

test('filterTasks filters by search, category, priority, and status', () => {
  const seed = createInitialSeedData(TODAY);
  const filtered = filterTasks(
    seed.tasks,
    {
      search: 'presentasi',
      categoryId: 'pekerjaan',
      priority: 'high',
      status: 'active',
      scope: 'today',
    },
    TODAY
  );

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'task-1');

  const sortedByDueDate = filterTasks(
    seed.tasks,
    {
      search: '',
      categoryId: 'all',
      priority: 'all',
      status: 'active',
      scope: 'all',
      sortBy: 'dueDate',
    },
    TODAY
  );
  assert.equal(sortedByDueDate[0].dueDate, TODAY);
});

test('custom category limit enforces max active categories and duplicate names', () => {
  const categories: Category[] = Array.from({ length: MAX_ACTIVE_CATEGORIES }, (_, i) => ({
    id: `cat-${i}`,
    name: `Kategori ${i}`,
    isBuiltIn: i < 3,
    isVisible: true,
    accentHex: '#0284C7',
  }));

  assert.equal(canAddCustomCategory(categories).ok, false);
  assert.ok(validateCategoryName('Kategori 1', categories) !== null);
  assert.equal(validateCategoryName('Kesehatan', categories), null);
});

test('calculateHabitStreak computes consecutive daily streak accurately', () => {
  const habit: Habit = {
    id: 'h1',
    title: 'Baca buku',
    categoryId: 'akademik',
    schedule: 'daily',
    completedDates: [
      addDaysISO(TODAY, -3),
      addDaysISO(TODAY, -2),
      addDaysISO(TODAY, -1),
      TODAY,
    ],
    createdAt: `${TODAY}T06:00:00.000Z`,
  };

  const streak = calculateHabitStreak(habit, TODAY);
  assert.equal(streak.current, 4);
  assert.equal(streak.best, 4);

  const pendingToday: Habit = {
    ...habit,
    completedDates: [addDaysISO(TODAY, -2), addDaysISO(TODAY, -1)],
  };
  assert.equal(calculateHabitStreak(pendingToday, TODAY).current, 2);
});

test('computeWeeklyAnalytics aggregates tasks, habits, and focus minutes', () => {
  const seed = createInitialSeedData(TODAY);
  const analytics = computeWeeklyAnalytics(
    seed.tasks,
    seed.categories,
    seed.habits,
    seed.focusSessions,
    TODAY
  );

  assert.equal(analytics.dailyPoints.length, 7);
  assert.equal(analytics.totalTasksCompletedWeek, 4);
  assert.equal(analytics.totalFocusMinutesWeek, 95);
  assert.equal(analytics.totalFocusSessionsWeek, 3);
  assert.ok(analytics.habitConsistencyPercent > 0 && analytics.habitConsistencyPercent <= 100);
});

test('formatTimer renders zero-padded MM:SS', () => {
  assert.equal(formatTimer(1500), '25:00');
  assert.equal(formatTimer(65), '01:05');
  assert.equal(formatTimer(0), '00:00');
});

test('validateCategoryName allows keeping own name when excludeCategoryId is passed', () => {
  const cats: Category[] = [
    { id: 'personal', name: 'Personal', isBuiltIn: true, isVisible: true, accentHex: '#0D9488' },
    { id: 'akademik', name: 'Akademik', isBuiltIn: true, isVisible: true, accentHex: '#2563EB' },
  ];
  assert.equal(validateCategoryName('Personal', cats, 'personal'), null);
  assert.ok(validateCategoryName('Akademik', cats, 'personal') !== null);
});

test('validateHabitTitle and clampFocusMinutes enforce safe bounds', () => {
  assert.ok(validateHabitTitle('  ') !== null);
  assert.equal(validateHabitTitle('Meditasi 10 menit'), null);
  assert.equal(clampFocusMinutes(0), 1);
  assert.equal(clampFocusMinutes(300), 180);
  assert.equal(clampFocusMinutes(37.6), 38);
});

test('pickNextFocusRecommendation selects top unfinished task and computes estimated minutes', () => {
  const seed = createInitialSeedData(TODAY);
  const top = pickNextFocusRecommendation(seed.tasks, TODAY);
  assert.ok(top !== null);
  assert.equal(top.completed, false);
  assert.equal(top.priority, 'high');

  const todayActive = seed.tasks.filter((t) => !t.completed && isTaskDueTodayOrOverdue(t, TODAY));
  assert.equal(computeTotalEstimatedMinutes(todayActive), 115);
  assert.equal(formatMinutesCompact(115), '1j 55m');
  assert.equal(formatMinutesCompact(45), '45 mnt');
});

test('reorderCategory and computeAreaActivityBreakdown manage Area Aktivitas cleanly', () => {
  const seed = createInitialSeedData(TODAY);
  const reordered = reorderCategory(seed.categories, 'pekerjaan', 'up');
  assert.deepEqual(
    reordered.map((c) => c.id),
    ['personal', 'pekerjaan', 'akademik']
  );

  assert.equal(clampWeeklyTarget(0), 1);
  assert.equal(clampWeeklyTarget(50), 30);

  const stats = computeAreaActivityBreakdown(
    seed.categories,
    seed.tasks,
    seed.habits,
    seed.focusSessions,
    TODAY
  );
  const pekerjaan = stats.find((s) => s.categoryId === 'pekerjaan');
  assert.ok(pekerjaan);
  assert.equal(pekerjaan.completedThisWeek, 2);
  assert.equal(pekerjaan.focusMinutesWeek, 50);
  assert.equal(pekerjaan.weeklyTarget, 6);
});

test('getDueScheduledNotifications triggers task lead-time, snooze, and habit alerts accurately', () => {
  const now = new Date(2026, 11, 2, 13, 46, 0, 0); // 2026-12-02 13:46 local
  const tasks: Task[] = [
    {
      id: 't-due',
      title: 'Meeting Produk',
      notes: '',
      categoryId: 'pekerjaan',
      priority: 'high',
      dueDate: TODAY,
      dueTime: '14:00',
      reminderMinutesBefore: 15, // triggers at 13:45 -> due at 13:46
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${TODAY}T08:00:00.000Z`,
    },
    {
      id: 't-future',
      title: 'Belajar Malam',
      notes: '',
      categoryId: 'akademik',
      priority: 'medium',
      dueDate: TODAY,
      dueTime: '20:00',
      reminderMinutesBefore: 15,
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${TODAY}T08:00:00.000Z`,
    },
    {
      id: 't-snoozed',
      title: 'Kirim Invoice',
      notes: '',
      categoryId: 'pekerjaan',
      priority: 'medium',
      dueDate: TODAY,
      dueTime: '13:00',
      snoozedUntil: computeSnoozedUntilKey(new Date(2026, 11, 2, 13, 35, 0, 0), 10), // 13:45
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${TODAY}T08:00:00.000Z`,
    },
  ];

  const habits: Habit[] = [
    {
      id: 'h-morning',
      title: 'Minum Air',
      categoryId: 'personal',
      schedule: 'daily',
      reminderTime: '13:30',
      completedDates: [],
      createdAt: `${TODAY}T06:00:00.000Z`,
    },
    {
      id: 'h-done',
      title: 'Olahraga',
      categoryId: 'personal',
      schedule: 'daily',
      reminderTime: '13:00',
      completedDates: [TODAY],
      createdAt: `${TODAY}T06:00:00.000Z`,
    },
  ];

  const triggerDt = computeTriggerDateTime(TODAY, '14:00', 15);
  assert.equal(triggerDt.getHours(), 13);
  assert.equal(triggerDt.getMinutes(), 45);

  const dueAlerts = getDueScheduledNotifications(tasks, habits, now, new Set());
  assert.equal(dueAlerts.length, 3);
  assert.ok(dueAlerts.some((a) => a.sourceId === 't-due'));
  assert.ok(dueAlerts.some((a) => a.sourceId === 't-snoozed' && a.isSnoozed));
  assert.ok(dueAlerts.some((a) => a.sourceId === 'h-morning'));

  // Deduplication via acknowledgedIds
  const ack = new Set(dueAlerts.map((a) => a.id));
  assert.equal(getDueScheduledNotifications(tasks, habits, now, ack).length, 0);

  // Upcoming alerts exclude already triggered ones and include 20:00 task
  const upcoming = getUpcomingTodayNotifications(tasks, habits, now);
  assert.equal(upcoming.length, 1);
  assert.equal(upcoming[0].sourceId, 't-future');
});

test('computeNextRecurrenceDate & createNextRecurringTask advance dates cleanly', () => {
  // 2026-12-04 is Friday -> weekdays next should be Monday 2026-12-07
  assert.equal(computeNextRecurrenceDate('2026-12-04', 'weekdays'), '2026-12-07');
  assert.equal(computeNextRecurrenceDate('2026-12-02', 'daily'), '2026-12-03');
  assert.equal(computeNextRecurrenceDate('2026-12-02', 'weekly'), '2026-12-09');
  // Monthly clamps Jan 31 -> Feb 28 on non-leap year
  assert.equal(computeNextRecurrenceDate('2026-01-31', 'monthly'), '2026-02-28');

  const recurringTask: Task = {
    id: 'rec-1',
    title: 'Laporan Mingguan',
    notes: 'Rutin',
    categoryId: 'pekerjaan',
    priority: 'high',
    dueDate: '2026-12-02',
    dueTime: '09:00',
    reminderMinutesBefore: 15,
    recurrence: 'weekly',
    completed: true,
    completedAt: '2026-12-02',
    subtasks: [{ id: 's1', title: 'Kumpulkan data', completed: true }],
    createdAt: '2026-12-01T08:00:00.000Z',
  };

  const next = createNextRecurringTask(recurringTask, '2026-12-02');
  assert.ok(next);
  assert.equal(next.dueDate, '2026-12-09');
  assert.equal(next.dueTime, '09:00');
  assert.equal(next.completed, false);
  assert.equal(next.subtasks[0].completed, false);
});

test('getTodayTimelineItems and sortTasks order timed items chronologically', () => {
  const seed = createInitialSeedData(TODAY);
  const timeline = getTodayTimelineItems(seed.tasks, seed.habits, TODAY);
  assert.ok(timeline.length >= 4);
  for (let i = 1; i < timeline.length; i += 1) {
    assert.ok(timeline[i - 1].time <= timeline[i].time);
  }

  const samePriorityTasks: Task[] = [
    {
      id: 'late',
      title: 'Sore',
      notes: '',
      categoryId: 'personal',
      priority: 'medium',
      dueDate: TODAY,
      dueTime: '17:00',
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${TODAY}T08:00:00.000Z`,
    },
    {
      id: 'early',
      title: 'Pagi',
      notes: '',
      categoryId: 'personal',
      priority: 'medium',
      dueDate: TODAY,
      dueTime: '08:30',
      completed: false,
      completedAt: null,
      subtasks: [],
      createdAt: `${TODAY}T08:00:00.000Z`,
    },
  ];
  assert.deepEqual(
    sortTasks(samePriorityTasks, TODAY).map((t) => t.id),
    ['early', 'late']
  );
});
