import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  Clock,
  FolderCog,
  Kanban,
  List,
  ListChecks,
  Pencil,
  Play,
  Search,
} from 'lucide-react';
import {
  Category,
  PriorityLevel,
  Subtask,
  Task,
  TaskFilterState,
  TaskRecurrence,
  TaskScopeFilter,
  TasksDisplayMode,
  TaskSortOption,
  TaskStatusFilter,
} from '../types/productivity';
import {
  addDaysISO,
  computeTotalEstimatedMinutes,
  filterTasks,
  formatDayShortHeaderID,
  formatMinutesCompact,
  formatShortDateID,
  getNextNDays,
  isTaskOverdue,
  isValidTimeHHMM,
  PRIORITY_LABELS,
} from '../utils/productivity';
import { AreaIcon } from './AreaIcon';
import { QuickAddBar } from './QuickAddBar';
import { TaskRow } from './TaskRow';

interface TasksViewProps {
  todayIso: string;
  defaultReminderMinutes?: number;
  categories: Category[];
  tasks: Task[];
  initialCategoryFilter?: string;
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
  onUpdateTask: (updated: Task) => void;
  onSelectTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onStartFocus: (task: Task) => void;
  onOpenCategoryManager: () => void;
  onClearCompleted: () => void;
}

const DISPLAY_MODES: {
  id: TasksDisplayMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'list', label: 'Daftar', icon: List },
  { id: 'board', label: 'Papan Prioritas', icon: Kanban },
  { id: 'agenda', label: 'Agenda 7 Hari', icon: CalendarDays },
];

const PRIORITY_COLUMNS: {
  level: PriorityLevel;
  title: string;
  hint: string;
  accentClass: string;
}[] = [
  {
    level: 'high',
    title: 'Prioritas Tinggi',
    hint: 'Dampak terbesar & mendesak',
    accentClass: 'text-amber-600 dark:text-amber-400',
  },
  {
    level: 'medium',
    title: 'Prioritas Sedang',
    hint: 'Eksekusi terstruktur minggu ini',
    accentClass: 'text-brand-accent',
  },
  {
    level: 'low',
    title: 'Prioritas Rendah',
    hint: 'Fleksibel saat waktu luang',
    accentClass: 'text-neutral-500 dark:text-neutral-400',
  },
];

export const TasksView: React.FC<TasksViewProps> = ({
  todayIso,
  defaultReminderMinutes = 15,
  categories,
  tasks,
  initialCategoryFilter = 'all',
  onAddTask,
  onToggleTask,
  onUpdateTask,
  onSelectTask,
  onDeleteTask,
  onStartFocus,
  onOpenCategoryManager,
  onClearCompleted,
}) => {
  const [displayMode, setDisplayMode] = useState<TasksDisplayMode>('list');
  const [filters, setFilters] = useState<TaskFilterState>({
    search: '',
    categoryId: initialCategoryFilter,
    priority: 'all',
    status: 'active',
    scope: 'all',
    sortBy: 'priority',
  });

  const visibleCategories = categories.filter((c) => c.isVisible);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const filteredTasks = filterTasks(tasks, filters, todayIso);
  const completedCount = tasks.filter((t) => t.completed).length;
  const tomorrowIso = addDaysISO(todayIso, 1);
  const next7Days = getNextNDays(todayIso, 7);

  const resetFilters = () => {
    setFilters({
      search: '',
      categoryId: 'all',
      priority: 'all',
      status: 'all',
      scope: 'all',
      sortBy: 'priority',
    });
  };

  const shiftPriority = (task: Task, direction: 'up' | 'down') => {
    const order: PriorityLevel[] = ['low', 'medium', 'high'];
    const idx = order.indexOf(task.priority);
    const nextIdx = direction === 'up' ? Math.min(2, idx + 1) : Math.max(0, idx - 1);
    if (nextIdx === idx) return;
    onUpdateTask({ ...task, priority: order[nextIdx] });
  };

  const rescheduleTask = (task: Task, nextDueDate: string) => {
    onUpdateTask({ ...task, dueDate: nextDueDate });
  };

  const overdueTasks = filteredTasks.filter((t) => isTaskOverdue(t, todayIso));
  const unscheduledTasks = filteredTasks.filter((t) => !t.dueDate);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
            Semua Tugas
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            Kelola dalam tampilan daftar, papan prioritas, atau agenda 7 hari.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800"
            role="tablist"
            aria-label="Mode tampilan tugas"
          >
            {DISPLAY_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = displayMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDisplayMode(mode.id)}
                  className={`relative px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-neutral-900 dark:text-neutral-50'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="tasksDisplayModePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-[#1B2234] shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                  <span className="relative z-10">{mode.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenCategoryManager}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#101522] hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderCog className="w-3.5 h-3.5 text-brand-accent" />
            <span>Sesuaikan Area</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800"
          role="tablist"
          aria-label="Filter area aktivitas tugas"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filters.categoryId === 'all'}
            onClick={() => setFilters((f) => ({ ...f, categoryId: 'all' }))}
            className={`relative px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filters.categoryId === 'all'
                ? 'text-neutral-900 dark:text-neutral-50'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            {filters.categoryId === 'all' && (
              <motion.span
                layoutId="tasksCategoryPill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-white dark:bg-[#1B2234] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">Semua Area</span>
          </button>

          {visibleCategories.map((cat) => {
            const active = filters.categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilters((f) => ({ ...f, categoryId: cat.id }))}
                className={`relative px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-neutral-900 dark:text-neutral-50'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="tasksCategoryPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white dark:bg-[#1B2234] shadow-xs"
                    aria-hidden="true"
                  />
                )}
                <span
                  className="relative z-10 flex items-center justify-center shrink-0"
                  style={{ color: cat.accentHex }}
                  aria-hidden="true"
                >
                  <AreaIcon iconKey={cat.iconKey} categoryId={cat.id} className="w-3.5 h-3.5" />
                </span>
                <span className="relative z-10">{cat.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Add pre-bound to currently viewed area */}
      <QuickAddBar
        categories={categories}
        defaultCategoryId={filters.categoryId !== 'all' ? filters.categoryId : undefined}
        defaultDueDate={filters.scope === 'today' ? todayIso : null}
        defaultReminderMinutes={defaultReminderMinutes}
        onAddTask={onAddTask}
      />

      {/* Search & Secondary Filters Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="tasks-search-input" className="sr-only">
            Cari tugas
          </label>
          <input
            id="tasks-search-input"
            type="search"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="Cari judul tugas, catatan, atau sub-tugas..."
            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="filter-scope" className="sr-only">
            Rentang waktu
          </label>
          <select
            id="filter-scope"
            value={filters.scope}
            onChange={(e) =>
              setFilters((f) => ({ ...f, scope: e.target.value as TaskScopeFilter }))
            }
            className="min-h-[40px] px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] text-xs sm:text-sm text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35 cursor-pointer"
          >
            <option value="all">Semua Waktu</option>
            <option value="today">Hari Ini & Terlambat</option>
            <option value="upcoming">7 Hari ke Depan</option>
          </select>

          <label htmlFor="filter-priority" className="sr-only">
            Filter prioritas
          </label>
          <select
            id="filter-priority"
            value={filters.priority}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                priority: e.target.value as PriorityLevel | 'all',
              }))
            }
            className="min-h-[40px] px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] text-xs sm:text-sm text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35 cursor-pointer"
          >
            <option value="all">Semua Prioritas</option>
            <option value="high">Prioritas {PRIORITY_LABELS.high}</option>
            <option value="medium">Prioritas {PRIORITY_LABELS.medium}</option>
            <option value="low">Prioritas {PRIORITY_LABELS.low}</option>
          </select>

          <label htmlFor="filter-status" className="sr-only">
            Filter status
          </label>
          <select
            id="filter-status"
            value={filters.status}
            onChange={(e) =>
              setFilters((f) => ({ ...f, status: e.target.value as TaskStatusFilter }))
            }
            className="min-h-[40px] px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] text-xs sm:text-sm text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35 cursor-pointer"
          >
            <option value="active">Belum Selesai</option>
            <option value="all">Semua Status</option>
            <option value="completed">Sudah Selesai</option>
          </select>

          <label htmlFor="filter-sort" className="sr-only">
            Urutkan tugas
          </label>
          <select
            id="filter-sort"
            value={filters.sortBy ?? 'priority'}
            onChange={(e) =>
              setFilters((f) => ({ ...f, sortBy: e.target.value as TaskSortOption }))
            }
            className="min-h-[40px] px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] text-xs sm:text-sm text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35 cursor-pointer"
          >
            <option value="priority">Urut: Prioritas</option>
            <option value="dueDate">Urut: Deadline Terdekat</option>
            <option value="newest">Urut: Terbaru</option>
          </select>
        </div>
      </div>

      {/* Mode 1: List View */}
      {displayMode === 'list' && (
        <section
          aria-label="Daftar tugas tersaring"
          className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3 border-b border-neutral-200/90 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span className="font-mono-num font-medium">
              {filteredTasks.length} tugas ditemukan · est.{' '}
              {formatMinutesCompact(computeTotalEstimatedMinutes(filteredTasks))}
            </span>
            <div className="flex items-center gap-3">
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={onClearCompleted}
                  className="text-neutral-600 dark:text-neutral-300 hover:text-amber-700 dark:hover:text-amber-400 font-medium cursor-pointer"
                >
                  Bersihkan Selesai ({completedCount})
                </button>
              )}
              {(filters.search ||
                filters.categoryId !== 'all' ||
                filters.priority !== 'all' ||
                filters.scope !== 'all' ||
                filters.status !== 'active') && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-brand-accent hover:underline font-medium cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          {filteredTasks.length > 0 ? (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              <AnimatePresence initial={false}>
                {filteredTasks.map((task) => (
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
            <div className="px-6 py-14 text-center">
              <ListChecks className="w-8 h-8 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                Tidak ada tugas yang sesuai filter saat ini
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Coba ubah filter status atau tambahkan tugas baru di atas.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 min-h-[38px] px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
              >
                Tampilkan Semua Tugas
              </button>
            </div>
          )}
        </section>
      )}

      {/* Mode 2: Priority Board (3-Column Kanban) */}
      {displayMode === 'board' && (
        <section
          aria-label="Papan prioritas tugas"
          className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start"
        >
          {PRIORITY_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.priority === col.level);
            const colMins = computeTotalEstimatedMinutes(colTasks);

            return (
              <div
                key={col.level}
                className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] overflow-hidden"
              >
                <div className="px-4 py-3.5 border-b border-neutral-200/90 dark:border-neutral-800 flex items-center justify-between gap-2">
                  <div>
                    <h2 className={`text-sm font-semibold ${col.accentClass}`}>
                      {col.title}
                    </h2>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {col.hint}
                    </p>
                  </div>
                  <div className="text-right font-mono-num">
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                      {colTasks.length} tugas
                    </span>
                    {colMins > 0 && (
                      <div className="text-[11px] text-neutral-400 dark:text-neutral-500">
                        {formatMinutesCompact(colMins)}
                      </div>
                    )}
                  </div>
                </div>

                {colTasks.length > 0 ? (
                  <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                    {colTasks.map((task) => {
                      const cat = categoryMap.get(task.categoryId);
                      const overdue = isTaskOverdue(task, todayIso);
                      return (
                        <div
                          key={task.id}
                          className="p-3.5 hover:bg-neutral-50/70 dark:hover:bg-neutral-900/40 transition-colors space-y-2"
                        >
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => onToggleTask(task.id)}
                              aria-label={
                                task.completed
                                  ? `Tandai ${task.title} belum selesai`
                                  : `Tandai ${task.title} selesai`
                              }
                              className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                                task.completed
                                  ? 'bg-brand-gradient border-transparent text-white'
                                  : 'border-neutral-300 dark:border-neutral-600 hover:border-blue-500'
                              }`}
                            >
                              {task.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                            </button>

                            <button
                              type="button"
                              onClick={() => onSelectTask(task)}
                              className={`flex-1 min-w-0 text-left text-xs sm:text-sm font-medium leading-snug cursor-pointer ${
                                task.completed
                                  ? 'line-through text-neutral-400 dark:text-neutral-500'
                                  : 'text-neutral-900 dark:text-neutral-100 hover:text-brand-accent'
                              }`}
                            >
                              {task.title}
                            </button>
                          </div>

                          <div className="pl-6 flex flex-wrap items-center justify-between gap-2">
                            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-x-2">
                              <span
                                className="inline-flex items-center gap-1 font-medium"
                                style={{ color: cat?.accentHex }}
                              >
                                <AreaIcon
                                  iconKey={cat?.iconKey}
                                  categoryId={task.categoryId}
                                  className="w-3 h-3"
                                />
                                {cat?.name ?? 'Personal'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-mono-num ${
                                  overdue ? 'text-amber-600 dark:text-amber-400 font-medium' : ''
                                }`}
                              >
                                {formatShortDateID(task.dueDate, todayIso)}
                                {isValidTimeHHMM(task.dueTime) ? ` · ${task.dueTime}` : ''}
                              </span>
                              {task.estimatedMinutes && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-num inline-flex items-center gap-0.5">
                                    <Clock className="w-2.5 h-2.5" aria-hidden="true" />
                                    {task.estimatedMinutes}m
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              {task.priority !== 'high' && (
                                <button
                                  type="button"
                                  onClick={() => shiftPriority(task, 'up')}
                                  aria-label={`Naikkan prioritas ${task.title}`}
                                  className="w-7 h-7 rounded-lg text-neutral-400 hover:text-brand-accent hover:bg-brand-soft flex items-center justify-center cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {task.priority !== 'low' && (
                                <button
                                  type="button"
                                  onClick={() => shiftPriority(task, 'down')}
                                  aria-label={`Turunkan prioritas ${task.title}`}
                                  className="w-7 h-7 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {!task.completed && (
                                <button
                                  type="button"
                                  onClick={() => onStartFocus(task)}
                                  aria-label={`Fokus pada ${task.title}`}
                                  className="w-7 h-7 rounded-lg text-neutral-400 hover:text-brand-accent hover:bg-brand-soft flex items-center justify-center cursor-pointer"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSelectTask(task)}
                                aria-label={`Edit ${task.title}`}
                                className="w-7 h-7 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="px-4 py-8 text-center text-xs text-neutral-400 dark:text-neutral-500">
                    Tidak ada tugas di kolom ini
                  </p>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Mode 3: 7-Day Agenda Planner */}
      {displayMode === 'agenda' && (
        <section aria-label="Agenda 7 hari ke depan" className="space-y-4">
          {overdueTasks.length > 0 && (
            <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/15 overflow-hidden">
              <div className="px-4 sm:px-5 py-3 border-b border-amber-200/70 dark:border-amber-900/40 flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-semibold text-amber-700 dark:text-amber-400">
                  Terlambat ({overdueTasks.length} tugas)
                </span>
                <span className="text-xs font-mono-num text-amber-600/80 dark:text-amber-400/80">
                  Jadwalkan ulang ke hari ini atau besok
                </span>
              </div>
              <div className="divide-y divide-amber-200/50 dark:divide-amber-900/30">
                {overdueTasks.map((task) => {
                  const cat = categoryMap.get(task.categoryId);
                  return (
                    <div
                      key={task.id}
                      className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                          {task.title}
                        </div>
                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          {cat?.name ?? 'Personal'} · Jadwal: {formatShortDateID(task.dueDate, todayIso)}
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => rescheduleTask(task, todayIso)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#101522] border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-brand-accent hover:bg-brand-soft cursor-pointer"
                        >
                          Pindah Hari Ini
                        </button>
                        <button
                          type="button"
                          onClick={() => rescheduleTask(task, tomorrowIso)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#101522] border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          Besok
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {next7Days.map((dayIso) => {
              const header = formatDayShortHeaderID(dayIso, todayIso);
              const dayTasks = filteredTasks.filter((t) => t.dueDate === dayIso);
              const dayMinutes = computeTotalEstimatedMinutes(dayTasks);
              const isToday = dayIso === todayIso;

              return (
                <div
                  key={dayIso}
                  className={`rounded-2xl border overflow-hidden ${
                    isToday
                      ? 'border-blue-300/80 dark:border-sky-800/70 bg-white dark:bg-[#101522]'
                      : 'border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522]'
                  }`}
                >
                  <div className="px-4 py-3 border-b border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          isToday
                            ? 'text-brand-gradient'
                            : 'text-neutral-900 dark:text-neutral-100'
                        }`}
                      >
                        {header.dayLabel}
                      </span>
                      <span className="text-xs font-mono-num text-neutral-400 dark:text-neutral-500">
                        {header.dateLabel}
                      </span>
                    </div>
                    <span className="text-xs font-mono-num text-neutral-500 dark:text-neutral-400">
                      {dayTasks.length} tugas
                      {dayMinutes > 0 ? ` · ${formatMinutesCompact(dayMinutes)}` : ''}
                    </span>
                  </div>

                  {dayTasks.length > 0 ? (
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                      {dayTasks.map((task) => {
                        const cat = categoryMap.get(task.categoryId);
                        return (
                          <div
                            key={task.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-neutral-50/70 dark:hover:bg-neutral-900/40"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => onToggleTask(task.id)}
                                aria-label={`Selesaikan ${task.title}`}
                                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                                  task.completed
                                    ? 'bg-brand-gradient border-transparent text-white'
                                    : 'border-neutral-300 dark:border-neutral-600'
                                }`}
                              >
                                {task.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => onSelectTask(task)}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <div
                                  className={`text-xs sm:text-sm font-medium truncate ${
                                    task.completed
                                      ? 'line-through text-neutral-400'
                                      : 'text-neutral-900 dark:text-neutral-100'
                                  }`}
                                >
                                  {task.title}
                                </div>
                                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                  {cat?.name ?? 'Personal'} · {PRIORITY_LABELS[task.priority]}
                                  {isValidTimeHHMM(task.dueTime) ? ` · ${task.dueTime}` : ''}
                                  {task.estimatedMinutes ? ` · ${task.estimatedMinutes}m` : ''}
                                </div>
                              </button>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {dayIso === todayIso && !task.completed && (
                                <button
                                  type="button"
                                  onClick={() => rescheduleTask(task, tomorrowIso)}
                                  className="px-2 py-1 rounded-md text-[11px] text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                                >
                                  Besok
                                </button>
                              )}
                              {!task.completed && (
                                <button
                                  type="button"
                                  onClick={() => onStartFocus(task)}
                                  aria-label={`Fokus pada ${task.title}`}
                                  className="w-7 h-7 rounded-lg text-neutral-400 hover:text-brand-accent hover:bg-brand-soft flex items-center justify-center cursor-pointer"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="px-4 py-6 text-center text-xs text-neutral-400 dark:text-neutral-500">
                      Kosong — ruang bernapas atau fokus mendalam
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {unscheduledTasks.length > 0 && (
            <div className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] overflow-hidden">
              <div className="px-4 sm:px-5 py-3 border-b border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between">
                <span className="text-xs sm:text-sm font-semibold text-neutral-700 dark:text-neutral-200">
                  Belum Dijadwalkan ({unscheduledTasks.length})
                </span>
              </div>
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                {unscheduledTasks.map((task) => {
                  const cat = categoryMap.get(task.categoryId);
                  return (
                    <div
                      key={task.id}
                      className="px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="text-xs sm:text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                          {task.title}
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {cat?.name ?? 'Personal'} · {PRIORITY_LABELS[task.priority]}
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => rescheduleTask(task, todayIso)}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-[11px] font-medium text-brand-accent hover:bg-brand-soft cursor-pointer"
                        >
                          + Hari Ini
                        </button>
                        <button
                          type="button"
                          onClick={() => rescheduleTask(task, tomorrowIso)}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          + Besok
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
