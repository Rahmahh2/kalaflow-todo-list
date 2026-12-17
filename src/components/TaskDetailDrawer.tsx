import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCircle2, Play, Plus, Trash2, X } from 'lucide-react';
import type {
  Category,
  PriorityLevel,
  Subtask,
  Task,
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

interface TaskDetailDrawerProps {
  task: Task | null;
  categories: Category[];
  onClose: () => void;
  onUpdateTask: (updated: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onStartFocus: (task: Task) => void;
}

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  task,
  categories,
  onClose,
  onUpdateTask,
  onDeleteTask,
  onStartFocus,
}) => {
  const todayIso = getTodayISODate();
  const tomorrowIso = addDaysISO(todayIso, 1);

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [categoryId, setCategoryId] = useState('personal');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState<number | null>(15);
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [estimatedMinutes, setEstimatedMinutes] = useState('25');
  const [completed, setCompleted] = useState(false);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setNotes(task.notes);
      setCategoryId(task.categoryId);
      setPriority(task.priority);
      setDueDate(task.dueDate ?? '');
      setDueTime(task.dueTime ?? '');
      setReminderMinutesBefore(
        task.reminderMinutesBefore === undefined ? 15 : task.reminderMinutesBefore
      );
      setRecurrence(task.recurrence ?? 'none');
      setEstimatedMinutes(task.estimatedMinutes ? String(task.estimatedMinutes) : '');
      setCompleted(task.completed);
      setSubtasks(task.subtasks);
      setError(null);
      setNewSubtask('');
    }
  }, [task]);

  useEffect(() => {
    if (!task) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [task, onClose]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    const err = validateTaskTitle(title);
    if (err) {
      setError(err);
      return;
    }

    const cleanedSubtasks = subtasks
      .map((st) => ({ ...st, title: st.title.trim() }))
      .filter((st) => st.title.length > 0);

    const parsedEst = Number(estimatedMinutes);
    const safeEst =
      estimatedMinutes.trim() && Number.isFinite(parsedEst) && parsedEst > 0
        ? Math.min(240, Math.max(5, Math.round(parsedEst)))
        : undefined;

    const effectiveDate = dueTime && !dueDate ? todayIso : dueDate || null;

    onUpdateTask({
      ...task,
      title: title.trim(),
      notes: notes.trim(),
      categoryId,
      priority,
      dueDate: effectiveDate,
      dueTime: dueTime || null,
      reminderMinutesBefore: dueTime ? reminderMinutesBefore : null,
      recurrence,
      snoozedUntil: null,
      estimatedMinutes: safeEst,
      completed,
      completedAt: completed ? (task.completedAt ?? todayIso) : null,
      subtasks: cleanedSubtasks,
    });
    onClose();
  };

  const handleAddSubtask = () => {
    const trimmed = newSubtask.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [
      ...prev,
      {
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        completed: false,
      },
    ]);
    setNewSubtask('');
  };

  const handleToggleSubtask = (id: string) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s))
    );
  };

  const handleRenameSubtask = (id: string, nextTitle: string) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title: nextTitle } : s))
    );
  };

  const handleDeleteSubtask = (id: string) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== id));
  };

  const visibleCategories = categories.filter((c) => c.isVisible || c.id === categoryId);

  return (
    <AnimatePresence>
      {task && (
        <div
          className="fixed inset-0 z-50 flex justify-end items-end sm:items-stretch"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-task-heading"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
          />

          {/* Slide-over drawer (desktop) / bottom sheet (mobile) */}
          <motion.div
            initial={{ opacity: 0, x: 28, y: 18 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 28, y: 18 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="relative z-10 w-full sm:max-w-lg max-h-[90vh] sm:max-h-full bg-white dark:bg-[#101522] border-t sm:border-t-0 sm:border-l border-neutral-200 dark:border-neutral-800 rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden"
          >
            {/* Mobile grab handle */}
            <div className="sm:hidden pt-3 pb-1 flex justify-center">
              <span className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-neutral-700" />
            </div>

            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-neutral-200 dark:border-neutral-800">
              <h2
                id="drawer-task-heading"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
              >
                Edit Detail Tugas
              </h2>
              <div className="flex items-center gap-2">
                {!completed && (
                  <button
                    type="button"
                    onClick={() => {
                      onStartFocus(task);
                      onClose();
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-brand-soft text-brand-accent hover:opacity-90 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Mulai Fokus</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup detail tugas"
                  className="min-w-[40px] min-h-[40px] rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Completion toggle strip */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50 px-3.5 py-2.5">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Status Tugas
                </span>
                <button
                  type="button"
                  onClick={() => setCompleted((c) => !c)}
                  aria-pressed={completed}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    completed
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                      : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{completed ? 'Sudah Selesai' : 'Aktif (Belum Selesai)'}</span>
                </button>
              </div>

              <div>
                <label
                  htmlFor="detail-task-title"
                  className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                >
                  Judul Tugas
                </label>
                <input
                  id="detail-task-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2.5 text-sm font-medium text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />
                {error && (
                  <p role="alert" className="mt-1.5 text-xs text-amber-600 dark:text-amber-400">
                    {error}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="detail-task-category"
                    className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                  >
                    Area Aktivitas
                  </label>
                  <select
                    id="detail-task-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  >
                    {visibleCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="detail-task-priority"
                    className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                  >
                    Prioritas
                  </label>
                  <select
                    id="detail-task-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                    className="w-full min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  >
                    {(['high', 'medium', 'low'] as PriorityLevel[]).map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="detail-task-date"
                    className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                  >
                    Tanggal Jatuh Tempo
                  </label>
                  <input
                    id="detail-task-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm font-mono-num text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                </div>

                <div>
                  <label
                    htmlFor="detail-task-time"
                    className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                  >
                    Jam Jadwal (HH:MM)
                  </label>
                  <input
                    id="detail-task-time"
                    type="time"
                    value={dueTime}
                    onChange={(e) => {
                      setDueTime(e.target.value);
                      if (e.target.value && !dueDate) {
                        setDueDate(todayIso);
                      }
                    }}
                    className="w-full min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm font-mono-num text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                </div>

                <div>
                  <label
                    htmlFor="detail-task-reminder"
                    className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                  >
                    Pengingat Notifikasi
                  </label>
                  <select
                    id="detail-task-reminder"
                    disabled={!dueTime}
                    value={reminderMinutesBefore === null ? 'none' : String(reminderMinutesBefore)}
                    onChange={(e) => {
                      const v = e.target.value;
                      setReminderMinutesBefore(v === 'none' ? null : Number(v));
                    }}
                    className="w-full min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35 disabled:opacity-50"
                  >
                    {REMINDER_OFFSET_OPTIONS.map((opt) => (
                      <option key={String(opt.value)} value={opt.value === null ? 'none' : String(opt.value)}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="detail-task-recurrence"
                    className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                  >
                    Pengulangan Otomatis
                  </label>
                  <select
                    id="detail-task-recurrence"
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                    className="w-full min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  >
                    {(Object.keys(RECURRENCE_LABELS) as TaskRecurrence[]).map((rec) => (
                      <option key={rec} value={rec}>
                        {RECURRENCE_LABELS[rec]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="detail-task-estimate"
                    className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                  >
                    Estimasi Durasi Pengerjaan (menit)
                  </label>
                  <input
                    id="detail-task-estimate"
                    type="number"
                    min={5}
                    max={240}
                    placeholder="Misal: 30"
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm font-mono-num text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-neutral-500 dark:text-neutral-400">Jadwal cepat:</span>
                <button
                  type="button"
                  onClick={() => setDueDate(todayIso)}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    dueDate === todayIso
                      ? 'bg-brand-soft text-brand-accent'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => setDueDate(tomorrowIso)}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    dueDate === tomorrowIso
                      ? 'bg-brand-soft text-brand-accent'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  Besok
                </button>
                {dueTime && (
                  <button
                    type="button"
                    onClick={() => setDueTime('')}
                    className="px-2.5 py-1 rounded-md text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                  >
                    Hapus jam
                  </button>
                )}
                {dueDate && (
                  <button
                    type="button"
                    onClick={() => {
                      setDueDate('');
                      setDueTime('');
                    }}
                    className="px-2.5 py-1 rounded-md text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                  >
                    Tanpa jadwal
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="detail-task-notes"
                  className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
                >
                  Catatan
                </label>
                <textarea
                  id="detail-task-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tulis rincian tambahan atau referensi tugas..."
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    Sub-tugas ({subtasks.filter((s) => s.completed).length}/{subtasks.length}) — klik teks untuk edit
                  </span>
                </div>

                <div className="flex items-center gap-2 mb-3">
                  <label htmlFor="detail-new-subtask" className="sr-only">
                    Tambah sub-tugas baru
                  </label>
                  <input
                    id="detail-new-subtask"
                    type="text"
                    value={newSubtask}
                    onChange={(e) => setNewSubtask(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSubtask();
                      }
                    }}
                    placeholder="Tambah langkah kecil..."
                    className="flex-1 min-w-0 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                  <button
                    type="button"
                    onClick={handleAddSubtask}
                    className="min-h-[40px] px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah</span>
                  </button>
                </div>

                {subtasks.length > 0 ? (
                  <ul className="divide-y divide-neutral-100 dark:divide-neutral-800/80 border border-neutral-200 dark:border-neutral-800 rounded-lg">
                    {subtasks.map((st) => (
                      <li key={st.id} className="flex items-center gap-2 px-3 py-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleSubtask(st.id)}
                          aria-label={`Tandai langkah ${st.title}`}
                          aria-pressed={st.completed}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                              st.completed
                                ? 'bg-brand-gradient border-transparent text-white'
                                : 'border-neutral-300 dark:border-neutral-600'
                            }`}
                          >
                            {st.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                          </span>
                        </button>
                        <input
                          type="text"
                          value={st.title}
                          onChange={(e) => handleRenameSubtask(st.id, e.target.value)}
                          aria-label={`Edit langkah ${st.title}`}
                          className={`flex-1 min-w-0 bg-transparent text-sm py-1 px-1.5 rounded focus:outline-none focus:ring-1 focus:ring-blue-500/40 ${
                            st.completed
                              ? 'line-through text-neutral-400 dark:text-neutral-500'
                              : 'text-neutral-800 dark:text-neutral-200'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteSubtask(st.id)}
                          aria-label={`Hapus langkah ${st.title}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center text-neutral-400 hover:text-amber-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-neutral-400 dark:text-neutral-500">
                    Belum ada sub-tugas. Pecah tugas besar menjadi langkah kecil agar lebih mudah diselesaikan.
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteTask(task.id);
                    onClose();
                  }}
                  className="min-h-[42px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Hapus Tugas
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Batal
                  </button>
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-brand-gradient bg-brand-gradient-hover text-white text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                  >
                    Simpan Perubahan
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
