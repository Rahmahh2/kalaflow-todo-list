import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  FolderCog,
  Moon,
  Play,
  Plus,
  Search,
  Settings,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { Category, Habit, Task, ViewId } from '../types/productivity';
import { formatShortDateID, isValidTimeHHMM, PRIORITY_LABELS } from '../utils/productivity';
import { AreaIcon } from './AreaIcon';

interface CommandPaletteModalProps {
  open: boolean;
  todayIso: string;
  isDark: boolean;
  tasks: Task[];
  habits: Habit[];
  categories: Category[];
  onClose: () => void;
  onNavigate: (view: ViewId, categoryFilter?: string) => void;
  onSelectTask: (task: Task) => void;
  onStartFocus: (task: Task) => void;
  onOpenCategoryManager: () => void;
  onOpenNotifications: () => void;
  onTestNotification: () => void;
  onToggleTheme: () => void;
  onFocusQuickAdd: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  todayIso,
  isDark,
  tasks,
  habits,
  categories,
  onClose,
  onNavigate,
  onSelectTask,
  onStartFocus,
  onOpenCategoryManager,
  onOpenNotifications,
  onTestNotification,
  onToggleTheme,
  onFocusQuickAdd,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const matchedTasks = useMemo(() => {
    const list = normalizedQuery
      ? tasks.filter(
          (t) =>
            t.title.toLowerCase().includes(normalizedQuery) ||
            t.notes.toLowerCase().includes(normalizedQuery)
        )
      : tasks.filter((t) => !t.completed);
    return list.slice(0, 6);
  }, [tasks, normalizedQuery]);

  const matchedCategories = useMemo(() => {
    const visible = categories.filter((c) => c.isVisible);
    if (!normalizedQuery) return visible;
    return visible.filter((c) => c.name.toLowerCase().includes(normalizedQuery));
  }, [categories, normalizedQuery]);

  const matchedHabits = useMemo(() => {
    if (!normalizedQuery) return [];
    return habits
      .filter((h) => h.title.toLowerCase().includes(normalizedQuery))
      .slice(0, 4);
  }, [habits, normalizedQuery]);

  const quickActions = [
    {
      id: 'new-task',
      label: 'Buat Tugas Baru',
      hint: 'Langsung tulis di Quick Add',
      icon: Plus,
      run: () => {
        onClose();
        onFocusQuickAdd();
      },
    },
    {
      id: 'open-area',
      label: 'Sesuaikan Area Aktivitas',
      hint: 'Atur ikon, warna, urutan & target mingguan',
      icon: FolderCog,
      run: () => {
        onClose();
        onOpenCategoryManager();
      },
    },
    {
      id: 'open-focus',
      label: 'Buka Mode Fokus',
      hint: 'Timer kustom & daftar sesi fokus',
      icon: Timer,
      run: () => {
        onClose();
        onNavigate('focus');
      },
    },
    {
      id: 'open-analytics',
      label: 'Buka Analitik Mingguan',
      hint: 'Lihat grafik & radar keseimbangan area',
      icon: BarChart3,
      run: () => {
        onClose();
        onNavigate('analytics');
      },
    },
    {
      id: 'toggle-theme',
      label: isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap',
      hint: 'Ubah tampilan workspace',
      icon: isDark ? Sun : Moon,
      run: () => {
        onToggleTheme();
        onClose();
      },
    },
    {
      id: 'open-notifications',
      label: 'Buka Pusat Notifikasi & Jadwal',
      hint: 'Lihat pengingat jatuh tempo & jadwal mendatang',
      icon: BellRing,
      run: () => {
        onClose();
        onOpenNotifications();
      },
    },
    {
      id: 'test-notification',
      label: 'Kirim Tes Notifikasi Sekarang',
      hint: 'Uji bunyi chime, toast & notifikasi browser',
      icon: BellRing,
      run: () => {
        onClose();
        onTestNotification();
      },
    },
    {
      id: 'open-settings',
      label: 'Buka Pengaturan Akun & Tema',
      hint: 'Profil, tema gradasi, notifikasi, dan timer',
      icon: Settings,
      run: () => {
        onClose();
        onNavigate('settings');
      },
    },
  ].filter(
    (act) =>
      !normalizedQuery ||
      act.label.toLowerCase().includes(normalizedQuery) ||
      act.hint.toLowerCase().includes(normalizedQuery)
  );

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pencarian cepat dan aksi workspace"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800">
              <Search className="w-4 h-4 text-brand-accent shrink-0" aria-hidden="true" />
              <label htmlFor="command-palette-input" className="sr-only">
                Cari tugas, area aktivitas, kebiasaan, atau aksi cepat
              </label>
              <input
                ref={inputRef}
                id="command-palette-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari tugas, area aktivitas, kebiasaan, atau ketik perintah..."
                className="flex-1 min-w-0 bg-transparent text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pencarian cepat"
                className="min-w-[32px] min-h-[32px] rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2.5 space-y-4">
              {quickActions.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
                    Aksi Cepat
                  </p>
                  <div className="space-y-0.5">
                    {quickActions.map((act) => {
                      const IconComp = act.icon;
                      return (
                        <button
                          key={act.id}
                          type="button"
                          onClick={act.run}
                          className="w-full px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-brand-soft/60 dark:hover:bg-neutral-800/70 transition-colors cursor-pointer group"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 group-hover:text-brand-accent flex items-center justify-center shrink-0">
                              <IconComp className="w-3.5 h-3.5" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs sm:text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                                {act.label}
                              </span>
                              <span className="block text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                                {act.hint}
                              </span>
                            </span>
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-neutral-300 group-hover:text-brand-accent shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchedTasks.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
                    {normalizedQuery ? 'Tugas Cocok' : 'Tugas Aktif'}
                  </p>
                  <div className="space-y-0.5">
                    {matchedTasks.map((task) => {
                      const cat = categoryMap.get(task.categoryId);
                      return (
                        <div
                          key={task.id}
                          className="px-3 py-2 rounded-xl flex items-center justify-between gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectTask(task);
                              onClose();
                            }}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <div className="text-xs sm:text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                              {task.title}
                            </div>
                            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              {cat?.name ?? 'Personal'} · Prioritas {PRIORITY_LABELS[task.priority]} ·{' '}
                              {formatShortDateID(task.dueDate, todayIso)}
                              {isValidTimeHHMM(task.dueTime) ? ` · ${task.dueTime}` : ''}
                            </div>
                          </button>
                          {!task.completed && (
                            <button
                              type="button"
                              onClick={() => {
                                onStartFocus(task);
                                onClose();
                              }}
                              aria-label={`Fokus pada ${task.title}`}
                              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-brand-soft text-brand-accent text-[11px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Fokus</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchedCategories.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
                    Area Aktivitas
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {matchedCategories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          onNavigate('tasks', cat.id);
                          onClose();
                        }}
                        className="px-3 py-2 rounded-xl flex items-center gap-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors cursor-pointer"
                      >
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${cat.accentHex}18`, color: cat.accentHex }}
                        >
                          <AreaIcon iconKey={cat.iconKey} categoryId={cat.id} className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 truncate">
                          {cat.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedHabits.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
                    Kebiasaan
                  </p>
                  <div className="space-y-0.5">
                    {matchedHabits.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          onNavigate('habits');
                          onClose();
                        }}
                        className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 text-brand-accent shrink-0" />
                        <span className="text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 truncate">
                          {h.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {quickActions.length === 0 &&
                matchedTasks.length === 0 &&
                matchedCategories.length === 0 &&
                matchedHabits.length === 0 && (
                  <p className="py-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                    Tidak ada hasil untuk &ldquo;{query}&rdquo;.
                  </p>
                )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
