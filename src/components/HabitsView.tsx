import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Check, Flame, Pencil, Plus, Repeat, Trash2, X } from 'lucide-react';
import { Category, Habit, HabitSchedule } from '../types/productivity';
import {
  calculateHabitStreak,
  getLastNDays,
  isHabitScheduledOnDate,
  isValidTimeHHMM,
  parseISODateLocal,
  validateHabitTitle,
} from '../utils/productivity';

interface HabitsViewProps {
  todayIso: string;
  categories: Category[];
  habits: Habit[];
  onAddHabit: (payload: {
    title: string;
    categoryId: string;
    schedule: HabitSchedule;
    reminderTime?: string | null;
  }) => void;
  onUpdateHabit: (habit: Habit) => void;
  onToggleHabitDate: (habitId: string, dateIso: string) => void;
  onDeleteHabit: (habitId: string) => void;
}

const SCHEDULE_LABELS: Record<HabitSchedule, string> = {
  daily: 'Setiap Hari',
  weekdays: 'Hari Kerja (Sen–Jum)',
  weekends: 'Akhir Pekan',
};

const DAY_INITIALS = ['M', 'S', 'S', 'R', 'K', 'J', 'S'];

export const HabitsView: React.FC<HabitsViewProps> = ({
  todayIso,
  categories,
  habits,
  onAddHabit,
  onUpdateHabit,
  onToggleHabitDate,
  onDeleteHabit,
}) => {
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('personal');
  const [schedule, setSchedule] = useState<HabitSchedule>('daily');
  const [reminderTime, setReminderTime] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Inline editing state
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('personal');
  const [editSchedule, setEditSchedule] = useState<HabitSchedule>('daily');
  const [editReminderTime, setEditReminderTime] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const visibleCategories = categories.filter((c) => c.isVisible);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const last7Days = getLastNDays(todayIso, 7);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateHabitTitle(title);
    if (err) {
      setError(err);
      return;
    }
    onAddHabit({
      title: title.trim(),
      categoryId,
      schedule,
      reminderTime: reminderTime || null,
    });
    setTitle('');
    setReminderTime('');
    setError(null);
  };

  const startEditHabit = (habit: Habit) => {
    setEditingHabitId(habit.id);
    setEditTitle(habit.title);
    setEditCategoryId(habit.categoryId);
    setEditSchedule(habit.schedule);
    setEditReminderTime(habit.reminderTime ?? '');
    setEditError(null);
  };

  const handleSaveEdit = (habit: Habit) => {
    const err = validateHabitTitle(editTitle);
    if (err) {
      setEditError(err);
      return;
    }
    onUpdateHabit({
      ...habit,
      title: editTitle.trim(),
      categoryId: editCategoryId,
      schedule: editSchedule,
      reminderTime: editReminderTime || null,
      snoozedUntil: null,
    });
    setEditingHabitId(null);
    setEditError(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
          Pelacak Kebiasaan
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
          Bangun konsistensi harian berdampingan dengan jadwal tugas Anda.
        </p>
      </div>

      {/* Add New Habit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-4"
        aria-label="Tambah kebiasaan baru"
      >
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="flex-1 min-w-0">
            <label htmlFor="new-habit-title" className="sr-only">
              Nama kebiasaan baru
            </label>
            <input
              id="new-habit-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Kebiasaan baru... (Contoh: Olahraga pagi 20 menit)"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label htmlFor="new-habit-category" className="sr-only">
              Kategori kebiasaan
            </label>
            <select
              id="new-habit-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-[42px] px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35 cursor-pointer"
            >
              {visibleCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <label htmlFor="new-habit-schedule" className="sr-only">
              Jadwal kebiasaan
            </label>
            <select
              id="new-habit-schedule"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value as HabitSchedule)}
              className="min-h-[42px] px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500/35 cursor-pointer"
            >
              <option value="daily">Setiap Hari</option>
              <option value="weekdays">Hari Kerja (Sen–Jum)</option>
              <option value="weekends">Akhir Pekan</option>
            </select>

            <label htmlFor="new-habit-time" className="sr-only">
              Jam pengingat kebiasaan
            </label>
            <div className="flex items-center gap-1.5 min-h-[42px] px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900">
              <Bell className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
              <input
                id="new-habit-time"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                aria-label="Jam pengingat kebiasaan"
                title="Jam pengingat harian (opsional)"
                className="bg-transparent text-xs sm:text-sm font-mono-num text-neutral-800 dark:text-neutral-200 focus:outline-none"
              />
            </div>

            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-brand-gradient bg-brand-gradient-hover text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Kebiasaan</span>
            </motion.button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-2 text-xs text-amber-600 dark:text-amber-400">
            {error}
          </p>
        )}
      </form>

      {/* 7-Day Habit Matrix */}
      <section
        aria-label="Matriks kebiasaan 7 hari terakhir"
        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4">
          <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Log Konsistensi 7 Hari Terakhir
          </span>
          <span className="text-xs font-mono-num text-neutral-500 dark:text-neutral-400">
            {habits.length} kebiasaan aktif
          </span>
        </div>

        {habits.length > 0 ? (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
            <AnimatePresence initial={false}>
              {habits.map((habit) => {
                const streak = calculateHabitStreak(habit, todayIso);
                const cat = categoryMap.get(habit.categoryId);
                const isEditing = editingHabitId === habit.id;

                return (
                  <motion.div
                    key={habit.id}
                    layout="position"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="p-4 sm:px-5 space-y-3"
                  >
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => {
                              setEditTitle(e.target.value);
                              if (editError) setEditError(null);
                            }}
                            aria-label={`Edit nama kebiasaan ${habit.title}`}
                            className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                          />
                          <select
                            value={editCategoryId}
                            onChange={(e) => setEditCategoryId(e.target.value)}
                            aria-label="Edit kategori kebiasaan"
                            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 cursor-pointer"
                          >
                            {visibleCategories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={editSchedule}
                            onChange={(e) => setEditSchedule(e.target.value as HabitSchedule)}
                            aria-label="Edit jadwal kebiasaan"
                            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 cursor-pointer"
                          >
                            <option value="daily">Setiap Hari</option>
                            <option value="weekdays">Hari Kerja (Sen–Jum)</option>
                            <option value="weekends">Akhir Pekan</option>
                          </select>
                          <input
                            type="time"
                            value={editReminderTime}
                            onChange={(e) => setEditReminderTime(e.target.value)}
                            aria-label="Edit jam pengingat kebiasaan"
                            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs sm:text-sm font-mono-num text-neutral-800 dark:text-neutral-200"
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(habit)}
                              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-brand-gradient bg-brand-gradient-hover text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingHabitId(null)}
                              aria-label="Batal edit kebiasaan"
                              className="min-w-[40px] min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        {editError && (
                          <p role="alert" className="text-xs text-amber-600 dark:text-amber-400">
                            {editError}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-[2px] shrink-0"
                              style={{ backgroundColor: cat?.accentHex ?? '#0D9488' }}
                              aria-hidden="true"
                            />
                            <h3 className="text-sm sm:text-[15px] font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                              {habit.title}
                            </h3>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                            <span>{cat?.name ?? 'Personal'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{SCHEDULE_LABELS[habit.schedule]}</span>
                            {isValidTimeHHMM(habit.reminderTime) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-num font-medium text-brand-accent">
                                  Pengingat {habit.reminderTime}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-brand-accent">
                              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                              <span className="text-brand-gradient">
                                Streak {streak.current} hari
                              </span>
                              <span className="text-neutral-500 dark:text-neutral-400 font-normal">
                                (Rekor {streak.best})
                              </span>
                            </span>
                          </div>
                        </div>

                        {/* 7-day clickable check-in strip + Edit/Delete */}
                        <div className="flex items-center justify-between lg:justify-end gap-2 sm:gap-3">
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            {last7Days.map((dateIso) => {
                              const dt = parseISODateLocal(dateIso);
                              const scheduled = isHabitScheduledOnDate(habit, dateIso);
                              const done = scheduled && habit.completedDates.includes(dateIso);
                              const isToday = dateIso === todayIso;

                              return (
                                <motion.button
                                  key={dateIso}
                                  type="button"
                                  disabled={!scheduled}
                                  whileTap={scheduled ? { scale: 0.92 } : undefined}
                                  onClick={() => onToggleHabitDate(habit.id, dateIso)}
                                  aria-label={`${habit.title} pada ${dateIso}${
                                    !scheduled ? ' (tidak dijadwalkan)' : done ? ' selesai' : ' belum'
                                  }`}
                                  aria-pressed={done}
                                  className={`min-w-[38px] sm:min-w-[42px] min-h-[46px] rounded-lg flex flex-col items-center justify-center gap-0.5 text-[11px] font-mono-num transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                    done
                                      ? 'bg-brand-gradient text-white shadow-xs'
                                      : isToday
                                        ? 'border border-blue-400 dark:border-sky-500/70 bg-brand-soft text-neutral-900 dark:text-neutral-100'
                                        : 'border border-neutral-200 dark:border-neutral-700 text-neutral-500 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-500'
                                  }`}
                                >
                                  <span className="text-[10px] opacity-80">
                                    {DAY_INITIALS[dt.getDay()]}
                                  </span>
                                  {done ? (
                                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                  ) : (
                                    <span>{dt.getDate()}</span>
                                  )}
                                </motion.button>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditHabit(habit)}
                              aria-label={`Edit kebiasaan ${habit.title}`}
                              className="min-w-[40px] min-h-[40px] rounded-lg text-neutral-400 hover:text-brand-accent hover:bg-brand-soft flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteHabit(habit.id)}
                              aria-label={`Hapus kebiasaan ${habit.title}`}
                              className="min-w-[40px] min-h-[40px] rounded-lg text-neutral-400 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <Repeat className="w-8 h-8 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
            <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
              Belum ada kebiasaan yang dilacak
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Tambahkan satu kebiasaan kecil untuk mulai membangun rutinitas harian.
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
