export type ViewId = 'today' | 'tasks' | 'habits' | 'focus' | 'analytics' | 'settings';

export type PriorityLevel = 'high' | 'medium' | 'low';

export type TaskStatusFilter = 'all' | 'active' | 'completed';

export type TaskScopeFilter = 'all' | 'today' | 'upcoming';

export type TaskSortOption = 'priority' | 'dueDate' | 'newest';

export type TasksDisplayMode = 'list' | 'board' | 'agenda';

export type HabitSchedule = 'daily' | 'weekdays' | 'weekends';

export type TaskRecurrence = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export type FocusSoundscapeId = 'none' | 'rain' | 'brown' | 'tick';

export type GradientThemeId = 'ocean' | 'emerald' | 'cobalt';

export type UserRoleId = 'Multi-Peran' | 'Mahasiswa' | 'Pekerja' | 'Freelancer';

export type CategoryIconKey =
  | 'user'
  | 'graduation'
  | 'briefcase'
  | 'heart'
  | 'wallet'
  | 'book'
  | 'compass'
  | 'sparkles';

export interface UserSettings {
  dailyTaskGoal: number;
  defaultFocusMinutes: number;
  gradientTheme: GradientThemeId;
  theme: 'light' | 'dark';
  soundEnabled: boolean;
  weekStartsOn: 'monday' | 'sunday';
  notificationsEnabled: boolean;
  defaultReminderMinutes: number; // 0, 5, 10, 15, 30, 60
  pomodoroAutoBreak: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRoleId;
  bio: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  isBuiltIn: boolean;
  isVisible: boolean;
  accentHex: string;
  iconKey?: CategoryIconKey;
  weeklyTarget?: number;
  description?: string;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  categoryId: string;
  priority: PriorityLevel;
  dueDate: string | null; // YYYY-MM-DD
  dueTime?: string | null; // HH:MM (24h local clock)
  reminderMinutesBefore?: number | null; // null = mati, 0 = tepat waktu, 5/15/30/60
  recurrence?: TaskRecurrence;
  snoozedUntil?: string | null; // YYYY-MM-DDTHH:MM local time
  estimatedMinutes?: number;
  completed: boolean;
  completedAt: string | null; // ISO timestamp or YYYY-MM-DD
  subtasks: Subtask[];
  createdAt: string;
}

export interface Habit {
  id: string;
  title: string;
  categoryId: string;
  schedule: HabitSchedule;
  reminderTime?: string | null; // HH:MM
  snoozedUntil?: string | null; // YYYY-MM-DDTHH:MM
  completedDates: string[]; // Array of YYYY-MM-DD
  createdAt: string;
}

export interface FocusSession {
  id: string;
  taskId: string | null;
  taskTitle: string;
  durationMinutes: number;
  completedAt: string; // YYYY-MM-DD
}

export interface ScheduledNotificationItem {
  id: string;
  sourceType: 'task' | 'habit';
  sourceId: string;
  title: string;
  subtitle: string;
  categoryId: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:MM
  triggerLocalKey: string; // YYYY-MM-DDTHH:MM
  isSnoozed: boolean;
  minutesUntilDue: number;
}

export interface TodayTimelineItem {
  id: string;
  sourceType: 'task' | 'habit';
  sourceId: string;
  title: string;
  time: string; // HH:MM
  categoryId: string;
  priority?: PriorityLevel;
  completed: boolean;
  estimatedMinutes?: number;
  reminderMinutesBefore?: number | null;
}

export interface TaskFilterState {
  search: string;
  categoryId: string; // 'all' or category id
  priority: PriorityLevel | 'all';
  status: TaskStatusFilter;
  scope: TaskScopeFilter;
  sortBy?: TaskSortOption;
}

export interface DailyCompletionPoint {
  date: string;
  label: string;
  tasksCompleted: number;
  habitsCompleted: number;
  focusMinutes: number;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  accentHex: string;
  iconKey: CategoryIconKey;
  activeCount: number;
  completedCount: number;
  completedThisWeek: number;
  weeklyTarget: number;
  targetProgressRatio: number;
  focusMinutesWeek: number;
  activeHabitsCount: number;
  totalCount: number;
}

export type DailyMoodId = 'focused' | 'steady' | 'energized' | 'tired';

export interface DailyReflection {
  date: string; // YYYY-MM-DD
  mood: DailyMoodId;
  note: string;
  updatedAt: string;
}

export interface DayHistorySnapshot {
  date: string; // YYYY-MM-DD
  shortLabel: string; // e.g. 'Sen', 'Sel'
  dayNumber: number;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  completedTasks: Task[];
  scheduledTasks: Task[];
  completedHabits: Habit[];
  scheduledHabits: Habit[];
  focusSessions: FocusSession[];
  focusMinutes: number;
  productivityScore: number; // 0-100 based on real completions
  intensityLevel: 0 | 1 | 2 | 3 | 4;
}

export interface WeekComparisonSummary {
  tasksCurrent: number;
  tasksPrevious: number;
  tasksDelta: number;
  focusMinutesCurrent: number;
  focusMinutesPrevious: number;
  focusMinutesDelta: number;
  habitRateCurrent: number;
  habitRatePrevious: number;
  habitRateDelta: number;
}

export interface ProductivityHistorySummary {
  days: DayHistorySnapshot[];
  productiveStreakDays: number;
  bestDay: DayHistorySnapshot | null;
  weekComparison: WeekComparisonSummary;
}

export interface WeeklyAnalytics {
  dailyPoints: DailyCompletionPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  totalTasksCompletedWeek: number;
  habitConsistencyPercent: number;
  totalFocusMinutesWeek: number;
  totalFocusSessionsWeek: number;
}

export interface WorkspacePayload {
  categories: Category[];
  tasks: Task[];
  habits: Habit[];
  focusSessions: FocusSession[];
  dailyReflections?: Record<string, DailyReflection>;
  settings: UserSettings;
}

export interface AppState {
  categories: Category[];
  tasks: Task[];
  habits: Habit[];
  focusSessions: FocusSession[];
  theme: 'light' | 'dark';
}
