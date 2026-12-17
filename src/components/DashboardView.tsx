import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Clock,
  Flame,
  Pencil,
  Play,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  Category,
  FocusSession,
  Habit,
  PriorityLevel,
  Subtask,
  Task,
  TaskRecurrence,
  ViewId,
} from '../types/productivity';
import {
  calculateHabitStreak,
  computeAreaActivityBreakdown,
  computeTotalEstimatedMinutes,
  formatDayHeaderID,
  formatMinutesCompact,
  formatShortDateID,
  getTodayTimelineItems,
  isHabitScheduledOnDate,
  isTaskDueTodayOrOverdue,
  isValidTimeHHMM,
  pickNextFocusRecommendation,
  PRIORITY_LABELS,
  sortTasks,
} from '../utils/productivity';
import { AreaIcon } from './AreaIcon';
import { QuickAddBar } from './QuickAddBar';
import { TaskRow } from './TaskRow';

interface DashboardViewProps {
  todayIso: string;
  currentTimeHHMM: string;
  userName: string;
  dailyTaskGoal: number;
  defaultReminderMinutes?: number;
  categories: Category[];
  tasks: Task[];
  habits: Habit[];
  focusSessions: FocusSession[];
  quickAddRef: React.RefObject<HTMLInputElement | null>;
  onAddTask: (payload: {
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
  }) => void;
  onToggleTask: (taskId: string) => void;
  onSelectTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onStartFocus: (task: Task) => void;
  onToggleHabitDate: (habitId: string, dateIso: string) => void;
  onNavigate: (view: ViewId, categoryFilter?: string) => void;
  onOpenCategoryManager: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  todayIso,
  currentTimeHHMM,
  userName,
  dailyTaskGoal,
  defaultReminderMinutes = 15,
  categories,
  tasks,
  habits,
  focusSessions,
  quickAddRef,
  onAddTask,
  onToggleTask,
  onSelectTask,
  onDeleteTask,
  onStartFocus,
  onToggleHabitDate,
  onNavigate,
  onOpenCategoryManager,
}) => {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const firstName = userName.trim().split(/\s+/)[0] || 'Anda';

  const todayTasks = sortTasks(
    tasks.filter((t) => isTaskDueTodayOrOverdue(t, todayIso)),
    todayIso
  );
  const activeTodayTasks = todayTasks.filter((t) => !t.completed);
  const activeTodayCount = activeTodayTasks.length;
  const estimatedWorkloadMins = computeTotalEstimatedMinutes(activeTodayTasks);

  const completedTodayCount = tasks.filter(
    (t) => t.completed && t.completedAt && t.completedAt.slice(0, 10) === todayIso
  ).length;
  const effectiveGoal = Math.max(1, dailyTaskGoal);
  const todayProgressRatio = Math.min(1, completedTodayCount / effectiveGoal);

  const scheduledTodayHabits = habits.filter((h) => isHabitScheduledOnDate(h, todayIso));
  const completedTodayHabits = scheduledTodayHabits.filter((h) =>
    h.completedDates.includes(todayIso)
  ).length;

  const focusMinutesToday = focusSessions
    .filter((s) => s.completedAt.slice(0, 10) === todayIso)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const areaStats = computeAreaActivityBreakdown(
    categories,
    tasks,
    habits,
    focusSessions,
    todayIso
  );

  const timelineItems = getTodayTimelineItems(tasks, habits, todayIso);
  const nextFocusTask = pickNextFocusRecommendation(tasks, todayIso);
  const nextFocusCategory = nextFocusTask ? categoryMap.get(nextFocusTask.categoryId) : undefined;

  return (
    <div className="space-y-6">
      {/* Editorial Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-brand-gradient">
            {formatDayHeaderID(todayIso)}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 mt-0.5 text-balance">
            Fokus Hari Ini, {firstName}
          </h1>
        </div>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md">
          Kelola tugas prioritas, estimasi waktu, rutinitas harian, dan keseimbangan area hidup dalam satu ruang.
        </p>
      </div>

      {/* 4-Column Summary Strip */}
      <section
        aria-label="Ringkasan produktivitas hari ini"
        className="grid grid-cols-2 lg:grid-cols-4 gap-px rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-neutral-200/90 dark:bg-neutral-800 overflow-hidden"
      >
        <div className="bg-white dark:bg-[#101522] p-4 sm:p-5">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Tugas Aktif Hari Ini
          </div>
          <div className="mt-2 flex items-baseline gap-2 flex-wrap">
            <span className="text-2xl sm:text-3xl font-bold font-mono-num text-neutral-900 dark:text-neutral-50">
              {activeTodayCount}
            </span>
            <span className="text-xs font-mono-num text-neutral-500 dark:text-neutral-400">
              {estimatedWorkloadMins > 0
                ? `· est. ${formatMinutesCompact(estimatedWorkloadMins)}`
                : 'perlu diselesaikan'}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#101522] p-4 sm:p-5">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Selesai Hari Ini
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono-num text-neutral-900 dark:text-neutral-50">
              {completedTodayCount}
            </span>
            <span className="text-xs font-mono-num text-neutral-500 dark:text-neutral-400">
              / {effectiveGoal} target harian
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
            <motion.div
              initial={false}
              animate={{ scaleX: todayProgressRatio }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: 'left' }}
              className="h-full w-full bg-brand-gradient rounded-full"
            />
          </div>
        </div>

        <div className="bg-white dark:bg-[#101522] p-4 sm:p-5">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Kebiasaan Terjaga
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono-num text-neutral-900 dark:text-neutral-50">
              {completedTodayHabits}
            </span>
            <span className="text-xs font-mono-num text-neutral-500 dark:text-neutral-400">
              / {scheduledTodayHabits.length} hari ini
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#101522] p-4 sm:p-5">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Waktu Fokus Hari Ini
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono-num text-brand-gradient">
              {focusMinutesToday}
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              menit fokus
            </span>
          </div>
        </div>
      </section>

      {/* Next-Best Focus Recommendation Banner */}
      {nextFocusTask && (
        <section
          aria-label="Rekomendasi fokus berikutnya"
          className="rounded-2xl border border-blue-200/80 dark:border-sky-900/50 bg-brand-soft px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-white/90 dark:bg-[#101522]/90 border border-neutral-200/70 dark:border-neutral-800"
              style={{ color: nextFocusCategory?.accentHex ?? '#2563EB' }}
              aria-hidden="true"
            >
              <AreaIcon
                iconKey={nextFocusCategory?.iconKey}
                categoryId={nextFocusTask.categoryId}
                className="w-4 h-4"
              />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-brand-accent">
                Prioritas Fokus Berikutnya
              </div>
              <p className="text-sm sm:text-[15px] font-semibold text-neutral-900 dark:text-neutral-50 truncate">
                {nextFocusTask.title}
              </p>
              <div className="text-xs text-neutral-600 dark:text-neutral-300 flex flex-wrap items-center gap-x-2">
                <span>{nextFocusCategory?.name ?? 'Personal'}</span>
                <span aria-hidden="true">·</span>
                <span>Prioritas {PRIORITY_LABELS[nextFocusTask.priority]}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {formatShortDateID(nextFocusTask.dueDate, todayIso)}
                  {isValidTimeHHMM(nextFocusTask.dueTime) ? ` · ${nextFocusTask.dueTime}` : ''}
                </span>
                {nextFocusTask.estimatedMinutes && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {nextFocusTask.estimatedMinutes} mnt
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSelectTask(nextFocusTask)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/80 dark:bg-[#101522]/80 border border-neutral-200/80 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-white dark:hover:bg-[#101522] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Detail</span>
            </button>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onStartFocus(nextFocusTask)}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-brand-gradient bg-brand-gradient-hover text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Fokus Sekarang</span>
            </motion.button>
          </div>
        </section>
      )}

      {/* Approach C Quick Add Bar */}
      <QuickAddBar
        categories={categories}
        defaultDueDate={todayIso}
        defaultReminderMinutes={defaultReminderMinutes}
        inputRef={quickAddRef}
        onAddTask={onAddTask}
      />

      {/* Main 2-Column Balanced Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Today's Task Queue */}
        <section
          aria-labelledby="today-tasks-heading"
          className="lg:col-span-7 rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5 border-b border-neutral-200/90 dark:border-neutral-800">
            <div>
              <h2
                id="today-tasks-heading"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
              >
                Daftar Tugas Hari Ini
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Diurutkan otomatis berdasarkan keterlambatan & prioritas tertinggi
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-brand-accent hover:bg-brand-soft inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>Semua Tugas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayTasks.length > 0 ? (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              <AnimatePresence initial={false}>
                {todayTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    category={categoryMap.get(task.categoryId)}
                    todayIso={todayIso}
                    onToggleComplete={onToggleTask}
                    onSelectTask={onSelectTask}
                    onStartFocus={onStartFocus}
                    onDeleteTask={onDeleteTask}
                  />
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <Sparkles className="w-8 h-8 text-brand-accent opacity-80 mx-auto mb-3" aria-hidden="true" />
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                Semua tugas hari ini sudah bersih!
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Tambahkan tugas baru di kolom atas atau tinjau jadwal minggu ini.
              </p>
            </div>
          )}
        </section>

        {/* Right: Today's Timeline + Habits + Customizable Area Aktivitas */}
        <div className="lg:col-span-5 space-y-6">
          {/* Chronological Today Schedule Timeline */}
          <section
            aria-labelledby="today-timeline-heading"
            className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-neutral-200/90 dark:border-neutral-800">
              <div>
                <h2
                  id="today-timeline-heading"
                  className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
                >
                  Timeline Jadwal Hari Ini
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Urutan aktivitas berwaktu &amp; pengingat harian
                </p>
              </div>
              <span className="text-xs font-mono-num font-semibold text-brand-accent shrink-0">
                Pukul {currentTimeHHMM}
              </span>
            </div>

            {timelineItems.length > 0 ? (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                {timelineItems.map((item) => {
                  const cat = categoryMap.get(item.categoryId);
                  const isUpcomingNow = !item.completed && item.time >= currentTimeHHMM;
                  const matchingTask =
                    item.sourceType === 'task'
                      ? tasks.find((t) => t.id === item.sourceId)
                      : undefined;

                  return (
                    <div
                      key={item.id}
                      className="px-4 sm:px-5 py-2.5 flex items-center gap-3 hover:bg-neutral-50/80 dark:hover:bg-neutral-900/40 transition-colors"
                    >
                      <span
                        className={`w-12 text-xs font-mono-num font-semibold shrink-0 ${
                          item.completed
                            ? 'text-neutral-400 dark:text-neutral-500 line-through'
                            : isUpcomingNow
                              ? 'text-brand-accent'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {item.time}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          if (item.sourceType === 'task') {
                            onToggleTask(item.sourceId);
                          } else {
                            onToggleHabitDate(item.sourceId, todayIso);
                          }
                        }}
                        aria-label={`Tandai ${item.title} ${item.completed ? 'belum selesai' : 'selesai'}`}
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          item.completed
                            ? 'bg-brand-gradient border-transparent text-white'
                            : 'border-neutral-300 dark:border-neutral-600 hover:border-blue-500'
                        }`}
                      >
                        {item.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (matchingTask) {
                            onSelectTask(matchingTask);
                          } else {
                            onNavigate('habits');
                          }
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p
                          className={`text-xs sm:text-sm font-medium truncate ${
                            item.completed
                              ? 'line-through text-neutral-400 dark:text-neutral-500'
                              : 'text-neutral-900 dark:text-neutral-100'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                          {cat?.name ?? 'Personal'} ·{' '}
                          {item.sourceType === 'habit' ? 'Kebiasaan' : 'Tugas'}
                          {item.estimatedMinutes ? ` · ~${item.estimatedMinutes}m` : ''}
                        </p>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-5 py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                Belum ada tugas atau kebiasaan dengan jam spesifik hari ini. Tambahkan jam di Quick Add untuk melihat timeline.
              </div>
            )}
          </section>

          {/* Today's Habit Check-in */}
          <section
            aria-labelledby="today-habits-heading"
            className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3.5 border-b border-neutral-200/90 dark:border-neutral-800">
              <div>
                <h2
                  id="today-habits-heading"
                  className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
                >
                  Kebiasaan Hari Ini
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Jaga konsistensi rutinitas harian Anda
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Kelola</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {scheduledTodayHabits.length > 0 ? (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                {scheduledTodayHabits.map((habit) => {
                  const done = habit.completedDates.includes(todayIso);
                  const streak = calculateHabitStreak(habit, todayIso);
                  const cat = categoryMap.get(habit.categoryId);

                  return (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() => onToggleHabitDate(habit.id, todayIso)}
                      aria-pressed={done}
                      className="w-full min-h-[56px] flex items-center justify-between gap-3 px-4 sm:px-5 py-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <motion.span
                          animate={{ scale: done ? [1, 1.15, 1] : 1 }}
                          transition={{ duration: 0.18 }}
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            done
                              ? 'bg-brand-gradient border-transparent text-white'
                              : 'border-neutral-300 dark:border-neutral-600'
                          }`}
                        >
                          {done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </motion.span>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium truncate ${
                              done
                                ? 'line-through text-neutral-400 dark:text-neutral-500'
                                : 'text-neutral-900 dark:text-neutral-100'
                            }`}
                          >
                            {habit.title}
                          </div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400">
                            {cat?.name ?? 'Personal'}
                            {isValidTimeHHMM(habit.reminderTime)
                              ? ` · Pukul ${habit.reminderTime}`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-xs font-mono-num font-medium text-neutral-600 dark:text-neutral-300 shrink-0">
                        <Flame
                          className={`w-3.5 h-3.5 ${
                            streak.current > 0
                              ? 'text-brand-accent'
                              : 'text-neutral-300 dark:text-neutral-600'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{streak.current} hr</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                Belum ada kebiasaan terjadwal hari ini.
              </div>
            )}
          </section>

          {/* Customizable Area Aktivitas Card */}
          <section
            aria-labelledby="area-balance-heading"
            className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2
                  id="area-balance-heading"
                  className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
                >
                  Area Aktivitas
                </h2>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Target mingguan & alokasi fokus per area hidup
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenCategoryManager}
                  aria-label="Sesuaikan area aktivitas"
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <SlidersHorizontal className="w-3 h-3 text-brand-accent" />
                  <span>Sesuaikan</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('analytics')}
                  className="min-h-[32px] px-2 py-1 text-xs font-medium text-brand-accent hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Analitik
                </button>
              </div>
            </div>

            <div className="space-y-3.5">
              {areaStats.map((area) => {
                const rawCat = categoryMap.get(area.categoryId);
                return (
                  <button
                    key={area.categoryId}
                    type="button"
                    onClick={() => onNavigate('tasks', area.categoryId)}
                    className="w-full text-left group cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-medium text-neutral-800 dark:text-neutral-200 group-hover:text-brand-accent transition-colors inline-flex items-center gap-2 min-w-0">
                        <span
                          className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${area.accentHex}18`,
                            color: area.accentHex,
                          }}
                          aria-hidden="true"
                        >
                          <AreaIcon
                            iconKey={area.iconKey}
                            categoryId={area.categoryId}
                            className="w-3.5 h-3.5"
                          />
                        </span>
                        <span className="truncate">{area.name}</span>
                      </span>

                      <span className="font-mono-num text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0">
                        {area.activeCount} aktif · {area.completedThisWeek}/{area.weeklyTarget} mgg
                        {area.focusMinutesWeek > 0 ? ` · ${area.focusMinutesWeek}m` : ''}
                      </span>
                    </div>

                    {rawCat?.description && (
                      <p className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate mb-1.5 pl-8">
                        {rawCat.description}
                      </p>
                    )}

                    <div className="h-1.5 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                      <motion.div
                        initial={false}
                        animate={{ scaleX: area.targetProgressRatio }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        style={{
                          transformOrigin: 'left',
                          backgroundColor: area.accentHex,
                        }}
                        className="h-full w-full rounded-full"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
