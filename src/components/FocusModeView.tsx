import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Coffee,
  Headphones,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Category,
  FocusSession,
  FocusSoundscapeId,
  Task,
} from '../types/productivity';
import {
  clampFocusMinutes,
  formatShortDateID,
  formatTimer,
  PRIORITY_LABELS,
} from '../utils/productivity';
import { SOUNDSCAPE_OPTIONS } from '../utils/soundscape';

interface FocusModeViewProps {
  todayIso: string;
  tasks: Task[];
  categories: Category[];
  focusSessions: FocusSession[];
  selectedTaskId: string | null;
  presetMinutes: number;
  totalConfiguredSeconds: number;
  secondsLeft: number;
  isRunning: boolean;
  soundscape: FocusSoundscapeId;
  pomodoroAutoBreak: boolean;
  onSelectSoundscape: (mode: FocusSoundscapeId) => void;
  onToggleAutoBreak: (enabled: boolean) => void;
  onSelectTaskId: (taskId: string | null) => void;
  onSelectPreset: (minutes: number) => void;
  onSetCustomDuration: (minutes: number, seconds: number) => void;
  onAdjustRemainingSeconds: (deltaSeconds: number) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onCompleteSession: () => void;
  onToggleTaskComplete: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onUpdateFocusSession: (session: FocusSession) => void;
  onDeleteFocusSession: (sessionId: string) => void;
}

const PRESETS = [
  { label: '15 mnt Cepat', minutes: 15 },
  { label: '25 mnt Pomodoro', minutes: 25 },
  { label: '45 mnt Deep Work', minutes: 45 },
  { label: '5 mnt Istirahat', minutes: 5 },
];

export const FocusModeView: React.FC<FocusModeViewProps> = ({
  todayIso,
  tasks,
  categories,
  focusSessions,
  selectedTaskId,
  presetMinutes,
  totalConfiguredSeconds,
  secondsLeft,
  isRunning,
  soundscape,
  pomodoroAutoBreak,
  onSelectSoundscape,
  onToggleAutoBreak,
  onSelectTaskId,
  onSelectPreset,
  onSetCustomDuration,
  onAdjustRemainingSeconds,
  onToggleRun,
  onReset,
  onCompleteSession,
  onToggleTaskComplete,
  onToggleSubtask,
  onUpdateFocusSession,
  onDeleteFocusSession,
}) => {
  const activeTasks = tasks.filter((t) => !t.completed);
  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? null;
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Custom duration editor state
  const [showCustomEditor, setShowCustomEditor] = useState(false);
  const [customMinutes, setCustomMinutes] = useState(String(presetMinutes));
  const [customSeconds, setCustomSeconds] = useState('0');
  const [customError, setCustomError] = useState<string | null>(null);

  // Session history edit state
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editSessionTitle, setEditSessionTitle] = useState('');
  const [editSessionMinutes, setEditSessionMinutes] = useState('25');

  const safeTotal = Math.max(1, totalConfiguredSeconds);
  const progress = 1 - secondsLeft / safeTotal;
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - Math.min(1, Math.max(0, progress)));

  const recentSessions = [...focusSessions].slice(-6).reverse();
  const isPresetMatch =
    totalConfiguredSeconds === presetMinutes * 60 &&
    PRESETS.some((p) => p.minutes === presetMinutes);

  const openCustomEditor = () => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    setCustomMinutes(String(mins));
    setCustomSeconds(String(secs));
    setCustomError(null);
    setShowCustomEditor((v) => !v);
  };

  const handleApplyCustomTimer = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(customMinutes);
    const secs = Number(customSeconds || 0);
    if (!Number.isFinite(mins) || !Number.isFinite(secs) || mins < 0 || secs < 0 || secs > 59) {
      setCustomError('Masukkan menit (0–180) dan detik (0–59) yang valid.');
      return;
    }
    const totalSecs = Math.round(mins) * 60 + Math.round(secs);
    if (totalSecs < 10) {
      setCustomError('Durasi minimal 10 detik.');
      return;
    }
    if (totalSecs > 180 * 60) {
      setCustomError('Durasi maksimal 180 menit.');
      return;
    }
    onSetCustomDuration(Math.round(mins), Math.round(secs));
    setCustomError(null);
    setShowCustomEditor(false);
  };

  const startEditSession = (session: FocusSession) => {
    setEditingSessionId(session.id);
    setEditSessionTitle(session.taskTitle);
    setEditSessionMinutes(String(session.durationMinutes));
  };

  const saveEditSession = (session: FocusSession) => {
    const trimmedTitle = editSessionTitle.trim() || 'Fokus Bebas';
    const nextMins = clampFocusMinutes(Number(editSessionMinutes) || session.durationMinutes);
    onUpdateFocusSession({
      ...session,
      taskTitle: trimmedTitle,
      durationMinutes: nextMins,
    });
    setEditingSessionId(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
          Mode Fokus
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
          Pilih tugas, sesuaikan durasi timer secara bebas, dan bekerja tanpa distraksi.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center: Focus Timer Stage */}
        <section
          aria-label="Pengatur waktu fokus"
          className="lg:col-span-7 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-6 sm:p-8 flex flex-col items-center text-center"
        >
          {/* Duration Presets + Custom Toggle */}
          <div
            className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800"
            role="group"
            aria-label="Pilihan durasi fokus"
          >
            {PRESETS.map((p) => {
              const active = isPresetMatch && presetMinutes === p.minutes && !showCustomEditor;
              return (
                <button
                  key={p.minutes}
                  type="button"
                  onClick={() => {
                    setShowCustomEditor(false);
                    onSelectPreset(p.minutes);
                  }}
                  className={`relative px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-neutral-900 dark:text-neutral-50'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="focusPresetPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-[#1B2234] shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{p.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={openCustomEditor}
              aria-expanded={showCustomEditor}
              className={`relative px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showCustomEditor || !isPresetMatch
                  ? 'text-brand-accent'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              {(showCustomEditor || !isPresetMatch) && (
                <motion.span
                  layoutId="focusPresetPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-white dark:bg-[#1B2234] shadow-xs"
                  aria-hidden="true"
                />
              )}
              <SlidersHorizontal className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">Sesuaikan</span>
            </button>
          </div>

          {/* Collapsible Custom Timer Editor */}
          <AnimatePresence initial={false}>
            {showCustomEditor && (
              <motion.form
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleApplyCustomTimer}
                className="w-full max-w-md mt-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/90 dark:bg-neutral-900/70 p-3.5 space-y-2.5 text-left"
                aria-label="Atur durasi timer kustom"
              >
                <div className="flex items-end gap-2.5">
                  <div className="flex-1">
                    <label
                      htmlFor="custom-timer-minutes"
                      className="block text-[11px] font-medium text-neutral-600 dark:text-neutral-300 mb-1"
                    >
                      Menit (0–180)
                    </label>
                    <input
                      id="custom-timer-minutes"
                      type="number"
                      min={0}
                      max={180}
                      value={customMinutes}
                      onChange={(e) => {
                        setCustomMinutes(e.target.value);
                        if (customError) setCustomError(null);
                      }}
                      className="w-full min-h-[38px] px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm font-mono-num text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                  </div>
                  <div className="w-24">
                    <label
                      htmlFor="custom-timer-seconds"
                      className="block text-[11px] font-medium text-neutral-600 dark:text-neutral-300 mb-1"
                    >
                      Detik (0–59)
                    </label>
                    <input
                      id="custom-timer-seconds"
                      type="number"
                      min={0}
                      max={59}
                      value={customSeconds}
                      onChange={(e) => {
                        setCustomSeconds(e.target.value);
                        if (customError) setCustomError(null);
                      }}
                      className="w-full min-h-[38px] px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm font-mono-num text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-1.5 rounded-lg bg-brand-gradient bg-brand-gradient-hover text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Terapkan
                  </button>
                </div>
                {customError && (
                  <p role="alert" className="text-xs text-amber-600 dark:text-amber-400">
                    {customError}
                  </p>
                )}
              </motion.form>
            )}
          </AnimatePresence>

          {/* Precision SVG Timer Ring */}
          <div className="relative my-7 flex items-center justify-center">
            {isRunning && (
              <motion.div
                aria-hidden="true"
                animate={{ scale: [0.97, 1.04, 0.97], opacity: [0.35, 0.65, 0.35] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-2 rounded-full bg-brand-soft pointer-events-none"
              />
            )}

            <svg className="w-60 h-60 -rotate-90 relative z-10" viewBox="0 0 240 240" aria-hidden="true">
              <defs>
                <linearGradient id="focusRingGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--grad-from)" />
                  <stop offset="55%" stopColor="var(--grad-via)" />
                  <stop offset="100%" stopColor="var(--grad-to)" />
                </linearGradient>
              </defs>
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                strokeWidth="8"
                className="stroke-neutral-100 dark:stroke-neutral-800"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                strokeWidth="8"
                strokeLinecap="round"
                stroke="url(#focusRingGradient)"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-500 ease-linear"
              />
            </svg>

            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
              <button
                type="button"
                onClick={openCustomEditor}
                title="Klik untuk ubah durasi timer"
                aria-label="Ubah durasi timer"
                className="text-5xl font-bold font-mono-num tracking-tight text-neutral-900 dark:text-neutral-50 hover:text-brand-accent transition-colors cursor-pointer"
                data-testid="focus-timer-display"
              >
                {formatTimer(secondsLeft)}
              </button>
              <span className="mt-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                {isRunning ? 'Sesi sedang berjalan' : 'Klik angka atau Sesuaikan untuk edit waktu'}
              </span>
            </div>
          </div>

          {/* Quick +/- Minute Stepper Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-5">
            <button
              type="button"
              onClick={() => onAdjustRemainingSeconds(-300)}
              aria-label="Kurangi 5 menit"
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-mono-num text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Minus className="w-3 h-3" />
              <span>5 mnt</span>
            </button>
            <button
              type="button"
              onClick={() => onAdjustRemainingSeconds(-60)}
              aria-label="Kurangi 1 menit"
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-mono-num text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Minus className="w-3 h-3" />
              <span>1 mnt</span>
            </button>
            <button
              type="button"
              onClick={() => onAdjustRemainingSeconds(60)}
              aria-label="Tambah 1 menit"
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-mono-num text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>1 mnt</span>
            </button>
            <button
              type="button"
              onClick={() => onAdjustRemainingSeconds(300)}
              aria-label="Tambah 5 menit"
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-mono-num text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>5 mnt</span>
            </button>
          </div>

          {/* Focused Task Selector */}
          <div className="w-full max-w-md mb-6 text-left">
            <label
              htmlFor="focus-task-select"
              className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1.5"
            >
              Tugas yang sedang dikerjakan
            </label>
            <select
              id="focus-task-select"
              value={selectedTaskId ?? ''}
              onChange={(e) => onSelectTaskId(e.target.value || null)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35 cursor-pointer"
            >
              <option value="">Fokus Bebas (Tanpa tugas tertentu)</option>
              {selectedTask && selectedTask.completed && (
                <option value={selectedTask.id}>
                  {selectedTask.title} (Selesai)
                </option>
              )}
              {activeTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          {/* Primary Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={onToggleRun}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-brand-gradient bg-brand-gradient-hover text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              {isRunning ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Jeda Timer</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Mulai Fokus</span>
                </>
              )}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onReset}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-sm font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onCompleteSession}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-sm font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-brand-accent" />
              <span>Catat Sesi</span>
            </motion.button>
          </div>

          {/* Ambient Soundscape & Pomodoro Auto-Break Controls */}
          <div className="w-full max-w-md mt-7 pt-5 border-t border-neutral-100 dark:border-neutral-800/80 space-y-4 text-left">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5 text-brand-accent" aria-hidden="true" />
                  <span>Audio Latar Fokus (Soundscape)</span>
                </span>
                <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                  {SOUNDSCAPE_OPTIONS.find((s) => s.id === soundscape)?.hint}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="radiogroup" aria-label="Pilih audio latar fokus">
                {SOUNDSCAPE_OPTIONS.map((opt) => {
                  const active = soundscape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onSelectSoundscape(opt.id)}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-brand-soft text-brand-accent border border-blue-200 dark:border-sky-800/70'
                          : 'border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-neutral-50/80 dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-neutral-800 cursor-pointer">
              <span className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300">
                <Coffee className="w-4 h-4 text-brand-accent shrink-0" aria-hidden="true" />
                <span>Otomatis siapkan jeda istirahat 5 mnt setelah sesi selesai</span>
              </span>
              <input
                type="checkbox"
                checked={pomodoroAutoBreak}
                onChange={(e) => onToggleAutoBreak(e.target.checked)}
                style={{ accentColor: 'var(--grad-via)' }}
                className="w-4 h-4 rounded cursor-pointer shrink-0"
              />
            </label>
          </div>
        </section>

        {/* Right: Active Task Checklist + Editable Recent Focus Sessions */}
        <div className="lg:col-span-5 space-y-6">
          <section
            aria-label="Detail tugas fokus aktif"
            className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5"
          >
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              Target Fokus Saat Ini
            </h2>

            {selectedTask ? (
              <div className="mt-3 space-y-4">
                <div>
                  <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {selectedTask.title}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    {categoryMap.get(selectedTask.categoryId)?.name ?? 'Personal'} · Prioritas{' '}
                    {PRIORITY_LABELS[selectedTask.priority]} ·{' '}
                    {formatShortDateID(selectedTask.dueDate, todayIso)}
                  </p>
                  {selectedTask.notes && (
                    <p className="mt-2.5 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed bg-neutral-50 dark:bg-neutral-900/70 rounded-lg p-3">
                      {selectedTask.notes}
                    </p>
                  )}
                </div>

                {selectedTask.subtasks.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                      Langkah Penyelesaian
                    </p>
                    <ul className="divide-y divide-neutral-100 dark:divide-neutral-800/80 border border-neutral-200 dark:border-neutral-800 rounded-lg">
                      {selectedTask.subtasks.map((st) => (
                        <li key={st.id}>
                          <button
                            type="button"
                            onClick={() => onToggleSubtask(selectedTask.id, st.id)}
                            aria-pressed={st.completed}
                            className="w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 cursor-pointer"
                          >
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                st.completed
                                  ? 'bg-brand-gradient border-transparent text-white'
                                  : 'border-neutral-300 dark:border-neutral-600'
                              }`}
                            >
                              {st.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                            </span>
                            <span
                              className={`text-xs sm:text-sm ${
                                st.completed
                                  ? 'line-through text-neutral-400'
                                  : 'text-neutral-800 dark:text-neutral-200'
                              }`}
                            >
                              {st.title}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onToggleTaskComplete(selectedTask.id)}
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:border-blue-500 hover:text-brand-accent text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer"
                >
                  {selectedTask.completed
                    ? 'Tugas Sudah Selesai'
                    : 'Tandai Tugas Ini Selesai'}
                </button>
              </div>
            ) : (
              <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Anda sedang dalam mode Fokus Bebas. Pilih tugas tertentu di menu sebelah kiri jika ingin melihat langkah sub-tugasnya di sini.
              </p>
            )}
          </section>

          <section
            aria-label="Riwayat sesi fokus terakhir"
            className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Riwayat Sesi Fokus
              </h2>
              <span className="text-xs font-mono-num text-neutral-500 dark:text-neutral-400">
                {focusSessions.length} total
              </span>
            </div>

            {recentSessions.length > 0 ? (
              <ul className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                {recentSessions.map((session) => {
                  const isEditing = editingSessionId === session.id;
                  return (
                    <li key={session.id} className="px-5 py-3">
                      {isEditing ? (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editSessionTitle}
                              onChange={(e) => setEditSessionTitle(e.target.value)}
                              aria-label="Edit judul sesi fokus"
                              className="flex-1 min-w-0 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                            />
                            <input
                              type="number"
                              min={1}
                              max={180}
                              value={editSessionMinutes}
                              onChange={(e) => setEditSessionMinutes(e.target.value)}
                              aria-label="Edit durasi menit sesi fokus"
                              className="w-16 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-2 py-1.5 text-xs font-mono-num text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                            />
                            <button
                              type="button"
                              onClick={() => saveEditSession(session)}
                              aria-label="Simpan sesi fokus"
                              className="min-w-[32px] min-h-[32px] rounded-lg bg-brand-gradient text-white flex items-center justify-center cursor-pointer shrink-0"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSessionId(null)}
                              aria-label="Batal edit sesi fokus"
                              className="min-w-[32px] min-h-[32px] rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-500 flex items-center justify-center cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                              {session.taskTitle}
                            </p>
                            <p className="text-xs font-mono-num text-neutral-500 dark:text-neutral-400">
                              {formatShortDateID(session.completedAt, todayIso)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-xs font-mono-num font-semibold text-brand-gradient mr-1">
                              {session.durationMinutes} mnt
                            </span>
                            <button
                              type="button"
                              onClick={() => startEditSession(session)}
                              aria-label={`Edit sesi ${session.taskTitle}`}
                              className="min-w-[32px] min-h-[32px] rounded-lg text-neutral-400 hover:text-brand-accent hover:bg-brand-soft flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteFocusSession(session.id)}
                              aria-label={`Hapus sesi ${session.taskTitle}`}
                              className="min-w-[32px] min-h-[32px] rounded-lg text-neutral-400 hover:text-amber-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="p-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                <Timer className="w-6 h-6 mx-auto mb-2 text-neutral-400" aria-hidden="true" />
                Belum ada sesi fokus tercatat.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
