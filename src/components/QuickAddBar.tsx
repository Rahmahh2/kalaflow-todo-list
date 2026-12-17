import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Plus,
  Repeat,
  X,
} from 'lucide-react';
import type {
  Category,
  PriorityLevel,
  Subtask,
  TaskRecurrence,
} from '../types/productivity';
import {
  addDaysISO,
  getTodayISODate,
  PRIORITY_LABELS,
  RECURRENCE_LABELS,
  REMINDER_OFFSET_OPTIONS,
  validateTaskTitle,
} from '../utils/productivity';

interface QuickAddBarProps {
  categories: Category[];
  defaultCategoryId?: string;
  defaultDueDate?: string | null;
  defaultReminderMinutes?: number;
  inputRef?: React.RefObject<HTMLInputElement | null>;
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
}

const DURATION_OPTIONS = [
  { label: '15m', value: 15 },
  { label: '25m', value: 25 },
  { label: '45m', value: 45 },
  { label: '60m', value: 60 },
];

export const QuickAddBar: React.FC<QuickAddBarProps> = ({
  categories,
  defaultCategoryId,
  defaultDueDate,
  defaultReminderMinutes = 15,
  inputRef,
  onAddTask,
}) => {
  const todayIso = getTodayISODate();
  const visibleCategories = categories.filter((c) => c.isVisible);
  const fallbackCategory = visibleCategories[0]?.id ?? 'personal';

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState(
    defaultCategoryId && visibleCategories.some((c) => c.id === defaultCategoryId)
      ? defaultCategoryId
      : fallbackCategory
  );
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [dueDate, setDueDate] = useState<string>(
    defaultDueDate === undefined ? todayIso : (defaultDueDate ?? '')
  );
  const [dueTime, setDueTime] = useState<string>('');
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState<number | null>(
    defaultReminderMinutes
  );
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(25);
  const [showFullDetail, setShowFullDetail] = useState(false);
  const [notes, setNotes] = useState('');
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultCategoryId && visibleCategories.some((c) => c.id === defaultCategoryId)) {
      setCategoryId(defaultCategoryId);
    } else if (!visibleCategories.some((c) => c.id === categoryId)) {
      setCategoryId(fallbackCategory);
    }
  }, [defaultCategoryId, categories]);

  const handleAddSubtaskDraft = () => {
    const trimmed = subtaskDraft.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [
      ...prev,
      {
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        completed: false,
      },
    ]);
    setSubtaskDraft('');
  };

  const handleRemoveSubtaskDraft = (id: string) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateTaskTitle(title);
    if (validationError) {
      setError(validationError);
      return;
    }

    const effectiveDate = dueTime && !dueDate ? todayIso : dueDate || null;

    onAddTask({
      title: title.trim(),
      categoryId,
      priority,
      dueDate: effectiveDate,
      dueTime: dueTime || null,
      reminderMinutesBefore: dueTime ? reminderMinutesBefore : null,
      recurrence,
      estimatedMinutes,
      notes: notes.trim(),
      subtasks,
    });

    setTitle('');
    setNotes('');
    setSubtasks([]);
    setSubtaskDraft('');
    setDueTime('');
    setRecurrence('none');
    setError(null);
    setShowFullDetail(false);
  };

  const tomorrowIso = addDaysISO(todayIso, 1);

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] p-3.5 sm:p-4 transition-colors"
      aria-label="Tambah tugas baru"
    >
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <span
            className="w-8 h-8 rounded-lg bg-brand-soft text-brand-accent flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Plus className="w-4 h-4" />
          </span>
          <label htmlFor="quick-add-title" className="sr-only">
            Judul tugas baru
          </label>
          <input
            ref={inputRef}
            id="quick-add-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Tulis tugas baru..."
            className="w-full min-w-0 bg-transparent text-sm sm:text-[15px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none py-1.5"
          />
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowFullDetail((v) => !v)}
            aria-expanded={showFullDetail}
            className="min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/70 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Detail Lengkap</span>
            {showFullDetail ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <motion.button
            type="submit"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-brand-gradient bg-brand-gradient-hover text-white text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            Tambah Tugas
          </motion.button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400 pl-10">
          {error}
        </p>
      )}

      {/* Smart defaults & quick inline selectors */}
      <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <label htmlFor="quick-add-category" className="text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
            Area:
          </label>
          <select
            id="quick-add-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/35 cursor-pointer"
          >
            {visibleCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-900 p-1 rounded-lg" role="group" aria-label="Pilih prioritas">
          {(['high', 'medium', 'low'] as PriorityLevel[]).map((lvl) => {
            const active = priority === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setPriority(lvl)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? lvl === 'high'
                      ? 'bg-brand-gradient text-white shadow-xs'
                      : 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                {PRIORITY_LABELS[lvl]}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Calendar className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setDueDate(todayIso)}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              dueDate === todayIso
                ? 'bg-brand-soft text-brand-accent'
                : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => setDueDate(tomorrowIso)}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              dueDate === tomorrowIso
                ? 'bg-brand-soft text-brand-accent'
                : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            Besok
          </button>
          <label htmlFor="quick-add-date" className="sr-only">
            Tanggal jatuh tempo kustom
          </label>
          <input
            id="quick-add-date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="min-h-[34px] px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-500/35"
          />
          <label htmlFor="quick-add-time" className="sr-only">
            Jam pengingat atau jadwal tugas
          </label>
          <input
            id="quick-add-time"
            type="time"
            value={dueTime}
            onChange={(e) => {
              const val = e.target.value;
              setDueTime(val);
              if (val && !dueDate) {
                setDueDate(todayIso);
              }
            }}
            aria-label="Jam jadwal tugas"
            title="Atur jam spesifik untuk jadwal & notifikasi"
            className="min-h-[34px] px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-500/35"
          />
          {dueTime && (
            <div className="flex items-center gap-1">
              <Bell className="w-3.5 h-3.5 text-brand-accent" aria-hidden="true" />
              <select
                aria-label="Waktu pengingat notifikasi"
                value={reminderMinutesBefore === null ? 'none' : String(reminderMinutesBefore)}
                onChange={(e) => {
                  const v = e.target.value;
                  setReminderMinutesBefore(v === 'none' ? null : Number(v));
                }}
                className="min-h-[34px] px-2 py-1 rounded-lg border border-blue-200 dark:border-sky-800/70 bg-brand-soft text-brand-accent text-xs font-medium focus:outline-none cursor-pointer"
              >
                {REMINDER_OFFSET_OPTIONS.map((opt) => (
                  <option key={String(opt.value)} value={opt.value === null ? 'none' : String(opt.value)}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          {dueDate && !dueTime && (
            <button
              type="button"
              onClick={() => setDueDate('')}
              aria-label="Hapus tanggal jatuh tempo"
              className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 px-1 cursor-pointer"
            >
              Tanpa jadwal
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 ml-auto flex-wrap">
          <div className="flex items-center gap-1">
            <Repeat className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
            <select
              aria-label="Pengulangan jadwal"
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
              className="min-h-[32px] px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 text-xs font-medium cursor-pointer"
            >
              {(Object.keys(RECURRENCE_LABELS) as TaskRecurrence[]).map((rec) => (
                <option key={rec} value={rec}>
                  {RECURRENCE_LABELS[rec]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Estimasi durasi tugas">
            <Clock className="w-3.5 h-3.5 text-neutral-400 mr-0.5" aria-hidden="true" />
            {DURATION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setEstimatedMinutes(opt.value)}
                className={`px-2 py-1 rounded-md font-mono-num text-[11px] font-medium transition-colors cursor-pointer ${
                  estimatedMinutes === opt.value
                    ? 'bg-brand-soft text-brand-accent'
                    : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progressive disclosure: full detail fields (notes + subtasks) */}
      <AnimatePresence initial={false}>
        {showFullDetail && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800/80 grid grid-cols-1 md:grid-cols-2 gap-3"
          >
            <div>
              <label
                htmlFor="quick-add-notes"
                className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5"
              >
                Catatan Tambahan
              </label>
              <textarea
                id="quick-add-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tambahkan konteks, tautan materi, atau catatan penting..."
                className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
              />
            </div>

            <div>
              <label
                htmlFor="quick-add-subtask"
                className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5"
              >
                Pecah Menjadi Sub-tugas ({subtasks.length})
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="quick-add-subtask"
                  type="text"
                  value={subtaskDraft}
                  onChange={(e) => setSubtaskDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtaskDraft();
                    }
                  }}
                  placeholder="Contoh: Cari 2 referensi utama"
                  className="flex-1 min-w-0 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />
                <button
                  type="button"
                  onClick={handleAddSubtaskDraft}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  + Langkah
                </button>
              </div>

              {subtasks.length > 0 && (
                <ul className="mt-2 space-y-1 max-h-28 overflow-y-auto">
                  {subtasks.map((st) => (
                    <li
                      key={st.id}
                      className="flex items-center justify-between gap-2 text-xs text-neutral-700 dark:text-neutral-300 py-1 px-2 rounded-md bg-neutral-50 dark:bg-neutral-900/70"
                    >
                      <span className="truncate">{st.title}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSubtaskDraft(st.id)}
                        aria-label={`Hapus langkah ${st.title}`}
                        className="text-neutral-400 hover:text-amber-600 p-0.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
};
