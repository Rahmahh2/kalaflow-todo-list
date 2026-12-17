import React from 'react';
import { motion } from 'motion/react';
import { CalendarPlus, Check, Pencil, Play, Trash2 } from 'lucide-react';
import { Category, Task } from '../types/productivity';
import {
  addDaysISO,
  formatReminderLabelID,
  formatShortDateID,
  isTaskOverdue,
  isValidTimeHHMM,
  PRIORITY_LABELS,
  RECURRENCE_LABELS,
} from '../utils/productivity';

interface TaskRowProps {
  task: Task;
  category: Category | undefined;
  todayIso: string;
  onToggleComplete: (taskId: string) => void;
  onSelectTask: (task: Task) => void;
  onStartFocus: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onRescheduleTomorrow?: (taskId: string) => void;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  category,
  todayIso,
  onToggleComplete,
  onSelectTask,
  onStartFocus,
  onDeleteTask,
  onRescheduleTomorrow,
}) => {
  const overdue = isTaskOverdue(task, todayIso);
  const tomorrowIso = addDaysISO(todayIso, 1);
  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;
  const totalSubtasks = task.subtasks.length;
  const dateLabel = formatShortDateID(task.dueDate, todayIso);

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="group flex items-start sm:items-center gap-2 sm:gap-3 px-3 sm:px-4 py-3 hover:bg-neutral-50/90 dark:hover:bg-neutral-900/50 transition-colors"
    >
      {/* Accessible 44x44 touch target checkbox */}
      <button
        type="button"
        onClick={() => onToggleComplete(task.id)}
        aria-label={
          task.completed
            ? `Tandai belum selesai: ${task.title}`
            : `Tandai selesai: ${task.title}`
        }
        aria-pressed={task.completed}
        className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center shrink-0 cursor-pointer"
      >
        <motion.span
          animate={{ scale: task.completed ? [1, 1.18, 1] : 1 }}
          whileTap={{ scale: 0.9 }}
          transition={{ duration: 0.18 }}
          className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
            task.completed
              ? 'bg-brand-gradient border-transparent text-white shadow-xs'
              : task.priority === 'high'
                ? 'border-blue-500/85 dark:border-sky-400/80 bg-white dark:bg-transparent group-hover:border-blue-600'
                : 'border-neutral-300 dark:border-neutral-600 bg-white dark:bg-transparent group-hover:border-neutral-500'
          }`}
        >
          {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
        </motion.span>
      </button>

      {/* Main clickable task summary opening Detail/Edit Drawer */}
      <button
        type="button"
        onClick={() => onSelectTask(task)}
        className="flex-1 min-w-0 text-left py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded-md"
      >
        <div
          className={`text-sm sm:text-[15px] font-medium leading-snug break-words transition-colors ${
            task.completed
              ? 'line-through text-neutral-400 dark:text-neutral-500'
              : 'text-neutral-900 dark:text-neutral-100'
          }`}
        >
          {task.title}
        </div>

        {/* Zero-pill unboxed metadata with typographic separators */}
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
          <span className="inline-flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-300">
            <span
              className="w-1.5 h-1.5 rounded-[2px] shrink-0"
              style={{ backgroundColor: category?.accentHex ?? '#0D9488' }}
              aria-hidden="true"
            />
            {category?.name ?? 'Personal'}
          </span>

          <span aria-hidden="true">·</span>

          <span
            className={
              task.priority === 'high' && !task.completed
                ? 'font-semibold text-brand-accent'
                : task.priority === 'medium' && !task.completed
                  ? 'font-medium text-amber-700 dark:text-amber-400'
                  : 'text-neutral-500 dark:text-neutral-400'
            }
          >
            Prioritas {PRIORITY_LABELS[task.priority]}
          </span>

          <span aria-hidden="true">·</span>

          <span
            className={`font-mono-num ${
              overdue
                ? 'font-semibold text-amber-700 dark:text-amber-400'
                : task.dueDate === todayIso && !task.completed
                  ? 'text-neutral-700 dark:text-neutral-200 font-medium'
                  : ''
            }`}
          >
            {overdue ? `Terlambat · ${dateLabel}` : dateLabel}
            {isValidTimeHHMM(task.dueTime) ? ` · ${task.dueTime}` : ''}
          </span>

          {isValidTimeHHMM(task.dueTime) && task.reminderMinutesBefore !== null && !task.completed && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-brand-accent font-medium">
                Pengingat {formatReminderLabelID(task.reminderMinutesBefore).toLowerCase()}
              </span>
            </>
          )}

          {task.recurrence && task.recurrence !== 'none' && (
            <>
              <span aria-hidden="true">·</span>
              <span>{RECURRENCE_LABELS[task.recurrence]}</span>
            </>
          )}

          {totalSubtasks > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {completedSubtasks}/{totalSubtasks} langkah
              </span>
            </>
          )}

          {typeof task.estimatedMinutes === 'number' && task.estimatedMinutes > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                ~{task.estimatedMinutes} mnt
              </span>
            </>
          )}
        </div>
      </button>

      {/* Row affordance actions: Focus, Tomorrow, Edit, Delete */}
      <div className="flex items-center gap-1 shrink-0">
        {!task.completed && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => onStartFocus(task)}
            aria-label={`Mulai mode fokus untuk ${task.title}`}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-brand-accent hover:bg-brand-soft transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Fokus</span>
          </motion.button>
        )}

        {!task.completed && onRescheduleTomorrow && task.dueDate !== tomorrowIso && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => onRescheduleTomorrow(task.id)}
            title="Geser jadwal ke besok"
            aria-label={`Geser tugas ${task.title} ke besok`}
            className="min-w-[40px] min-h-[40px] px-2 rounded-lg text-neutral-500 hover:text-brand-accent hover:bg-brand-soft transition-colors flex items-center justify-center gap-1 cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span className="hidden xl:inline text-xs font-medium">Besok</span>
          </motion.button>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => onSelectTask(task)}
          aria-label={`Edit tugas ${task.title}`}
          className="min-w-[40px] min-h-[40px] px-2 rounded-lg text-neutral-500 hover:text-brand-accent hover:bg-brand-soft transition-colors flex items-center justify-center gap-1 cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span className="hidden md:inline text-xs font-medium">Edit</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => onDeleteTask(task.id)}
          aria-label={`Hapus tugas ${task.title}`}
          className="min-w-[40px] min-h-[40px] rounded-lg text-neutral-400 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/70 transition-colors flex items-center justify-center cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </motion.button>
      </div>
    </motion.div>
  );
};
