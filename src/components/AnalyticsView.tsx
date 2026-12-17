import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  NotebookPen,
  Sparkles,
  Timer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  Category,
  DailyMoodId,
  DailyReflection,
  FocusSession,
  Habit,
  Task,
} from '../types/productivity';
import {
  addDaysISO,
  computeExtendedDailyPoints,
  computeProductivityHistorySummary,
  computeWeeklyAnalytics,
  formatDayHeaderID,
  formatMinutesCompact,
  formatShortDateID,
  isValidTimeHHMM,
  MOOD_LABELS,
  PRIORITY_LABELS,
} from '../utils/productivity';
import { AreaIcon } from './AreaIcon';

interface AnalyticsViewProps {
  todayIso: string;
  dailyTaskGoal: number;
  tasks: Task[];
  categories: Category[];
  habits: Habit[];
  focusSessions: FocusSession[];
  dailyReflections: Record<string, DailyReflection>;
  onSaveReflection: (reflection: DailyReflection) => void;
  onSelectTask?: (task: Task) => void;
}

const MOOD_OPTIONS: DailyMoodId[] = ['focused', 'energized', 'steady', 'tired'];

function formatDeltaLabel(delta: number, unit: string): {
  text: string;
  tone: 'up' | 'down' | 'flat';
} {
  if (delta > 0) return { text: `+${delta} ${unit} vs pekan lalu`, tone: 'up' };
  if (delta < 0) return { text: `${delta} ${unit} vs pekan lalu`, tone: 'down' };
  return { text: `Sama dengan pekan lalu`, tone: 'flat' };
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  todayIso,
  dailyTaskGoal,
  tasks,
  categories,
  habits,
  focusSessions,
  dailyReflections = {},
  onSaveReflection,
  onSelectTask,
}) => {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [chartDays, setChartDays] = useState<7 | 14>(7);
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);

  const safeReflections = dailyReflections ?? {};
  const existingReflection = safeReflections[selectedDateIso];
  const [moodDraft, setMoodDraft] = useState<DailyMoodId>(
    existingReflection?.mood ?? 'focused'
  );
  const [noteDraft, setNoteDraft] = useState<string>(existingReflection?.note ?? '');
  const [reflectionSavedFeedback, setReflectionSavedFeedback] = useState(false);

  useEffect(() => {
    const entry = safeReflections[selectedDateIso];
    setMoodDraft(entry?.mood ?? 'focused');
    setNoteDraft(entry?.note ?? '');
    setReflectionSavedFeedback(false);
  }, [selectedDateIso, dailyReflections]);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const analytics = computeWeeklyAnalytics(
    tasks,
    categories,
    habits,
    focusSessions,
    todayIso
  );

  const extendedPoints = computeExtendedDailyPoints(
    todayIso,
    chartDays,
    tasks,
    habits,
    focusSessions
  );

  // 35 days back + today + 6 days ahead = 42 days (6 clean 7-day rows)
  const history = computeProductivityHistorySummary(
    todayIso,
    35,
    6,
    tasks,
    habits,
    focusSessions,
    dailyTaskGoal
  );

  const selectedDay =
    history.days.find((d) => d.date === selectedDateIso) ??
    history.days.find((d) => d.isToday) ??
    history.days[0];

  const maxDailyActivity = Math.max(
    1,
    ...extendedPoints.map((p) => p.tasksCompleted + p.habitsCompleted)
  );

  const hasAnyChartActivity = extendedPoints.some(
    (d) => d.tasksCompleted > 0 || d.habitsCompleted > 0 || d.focusMinutes > 0
  );

  const handleCopyWeeklyReport = async () => {
    const lines = [
      `Ringkasan Produktivitas KalaFlow (${formatDayHeaderID(todayIso)})`,
      `- Tugas Selesai (7 hari): ${analytics.totalTasksCompletedWeek}`,
      `- Konsistensi Kebiasaan: ${analytics.habitConsistencyPercent}%`,
      `- Total Waktu Fokus: ${analytics.totalFocusMinutesWeek} menit (${analytics.totalFocusSessionsWeek} sesi)`,
      `- Streak Produktif: ${history.productiveStreakDays} hari berturut-turut`,
      '',
      'Keseimbangan Area Aktivitas:',
      ...analytics.categoryBreakdown.map(
        (item) =>
          `- ${item.name}: ${item.completedThisWeek}/${item.weeklyTarget} target minggu ini · ${item.focusMinutesWeek} menit fokus · ${item.activeCount} tugas aktif`
      ),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
    } catch {
      // Ignore clipboard restriction in headless environment
    }
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2400);
  };

  const handleSubmitReflection = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveReflection({
      date: selectedDateIso,
      mood: moodDraft,
      note: noteDraft.trim().slice(0, 280),
      updatedAt: new Date().toISOString(),
    });
    setReflectionSavedFeedback(true);
    window.setTimeout(() => setReflectionSavedFeedback(false), 2200);
  };

  // Compute radial polygon points when >= 3 areas exist
  const radarItems = analytics.categoryBreakdown;
  const radarCount = radarItems.length;
  const cx = 110;
  const cy = 110;
  const maxR = 72;

  const radarVertices = radarItems.map((item, idx) => {
    const angle = (Math.PI * 2 * idx) / Math.max(1, radarCount) - Math.PI / 2;
    const ratio = Math.max(0.14, item.targetProgressRatio);
    return {
      item,
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
      outerX: cx + Math.cos(angle) * maxR,
      outerY: cy + Math.sin(angle) * maxR,
      labelX: cx + Math.cos(angle) * (maxR + 18),
      labelY: cy + Math.sin(angle) * (maxR + 18),
    };
  });

  const polygonPoints = radarVertices
    .map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)}`)
    .join(' ');

  const taskDelta = formatDeltaLabel(history.weekComparison.tasksDelta, 'tugas');
  const habitDelta = formatDeltaLabel(history.weekComparison.habitRateDelta, '%');
  const focusDelta = formatDeltaLabel(history.weekComparison.focusMinutesDelta, 'mnt');

  const yesterdayIso = addDaysISO(todayIso, -1);
  const tomorrowIso = addDaysISO(todayIso, 1);

  // Real earned milestones derived from actual workspace metrics
  const milestones = [
    {
      title: 'Ritme Konsisten',
      detail:
        history.productiveStreakDays >= 3
          ? `${history.productiveStreakDays} hari berturut-turut aktif`
          : 'Capai 3 hari produktif beruntun',
      unlocked: history.productiveStreakDays >= 3,
    },
    {
      title: 'Fokus Mendalam',
      detail:
        analytics.totalFocusMinutesWeek >= 60
          ? `${analytics.totalFocusMinutesWeek} mnt fokus pekan ini`
          : 'Kumpulkan 60 mnt fokus dalam 7 hari',
      unlocked: analytics.totalFocusMinutesWeek >= 60,
    },
    {
      title: 'Penuntas Target',
      detail:
        analytics.totalTasksCompletedWeek >= dailyTaskGoal
          ? `${analytics.totalTasksCompletedWeek} tugas tuntas pekan ini`
          : `Tuntaskan ${dailyTaskGoal} tugas dalam sepekan`,
      unlocked: analytics.totalTasksCompletedWeek >= dailyTaskGoal,
    },
    {
      title: 'Kebiasaan Terjaga',
      detail:
        analytics.habitConsistencyPercent >= 70
          ? `Konsistensi ${analytics.habitConsistencyPercent}% pekan ini`
          : 'Jaga konsistensi kebiasaan >= 70%',
      unlocked: analytics.habitConsistencyPercent >= 70,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 text-balance">
            Riwayat &amp; Analitik Produktivitas
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            Tinjau jejak produktivitas hari-hari sebelumnya, bandingkan progres mingguan, dan pantau rencana hari mendatang.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyWeeklyReport}
          className="min-h-[38px] px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#101522] hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer transition-colors"
        >
          {copiedSummary ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>Ringkasan Tersalin</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-brand-accent" />
              <span>Salin Ringkasan Mingguan</span>
            </>
          )}
        </button>
      </div>

      {/* 4-Column KPI Strip with Week-over-Week Comparison */}
      <section
        aria-label="Ringkasan statistik dan perbandingan mingguan"
        className="grid grid-cols-2 lg:grid-cols-4 gap-px rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-neutral-200/90 dark:bg-neutral-800 overflow-hidden"
      >
        <div className="p-4 sm:p-5 bg-white dark:bg-[#101522]">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Tugas Selesai (7 Hari)
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-neutral-900 dark:text-neutral-50">
            {analytics.totalTasksCompletedWeek}
          </div>
          <div
            className={`mt-1.5 text-[11px] font-mono-num inline-flex items-center gap-1 ${
              taskDelta.tone === 'up'
                ? 'text-emerald-600 dark:text-emerald-400'
                : taskDelta.tone === 'down'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {taskDelta.tone === 'up' && <TrendingUp className="w-3 h-3" aria-hidden="true" />}
            {taskDelta.tone === 'down' && <TrendingDown className="w-3 h-3" aria-hidden="true" />}
            <span>{taskDelta.text}</span>
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#101522]">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Konsistensi Kebiasaan
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-brand-gradient">
            {analytics.habitConsistencyPercent}%
          </div>
          <div
            className={`mt-1.5 text-[11px] font-mono-num inline-flex items-center gap-1 ${
              habitDelta.tone === 'up'
                ? 'text-emerald-600 dark:text-emerald-400'
                : habitDelta.tone === 'down'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {habitDelta.tone === 'up' && <TrendingUp className="w-3 h-3" aria-hidden="true" />}
            {habitDelta.tone === 'down' && <TrendingDown className="w-3 h-3" aria-hidden="true" />}
            <span>{habitDelta.text}</span>
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#101522]">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Total Waktu Fokus
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold font-mono-num text-neutral-900 dark:text-neutral-50">
              {analytics.totalFocusMinutesWeek}
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">menit</span>
          </div>
          <div
            className={`mt-1.5 text-[11px] font-mono-num inline-flex items-center gap-1 ${
              focusDelta.tone === 'up'
                ? 'text-emerald-600 dark:text-emerald-400'
                : focusDelta.tone === 'down'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {focusDelta.tone === 'up' && <TrendingUp className="w-3 h-3" aria-hidden="true" />}
            {focusDelta.tone === 'down' && <TrendingDown className="w-3 h-3" aria-hidden="true" />}
            <span>{focusDelta.text}</span>
          </div>
        </div>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#101522]">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Streak Hari Produktif
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold font-mono-num text-neutral-900 dark:text-neutral-50">
              {history.productiveStreakDays}
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">hari beruntun</span>
          </div>
          <div className="mt-1.5 text-[11px] font-mono-num text-neutral-500 dark:text-neutral-400 inline-flex items-center gap-1">
            <Flame className="w-3 h-3 text-brand-accent" aria-hidden="true" />
            <span>
              {history.bestDay
                ? `Terbaik: ${formatShortDateID(history.bestDay.date, todayIso)} (${history.bestDay.productivityScore}/100)`
                : 'Belum ada hari puncak'}
            </span>
          </div>
        </div>
      </section>

      {/* Interactive 42-Day History Matrix + Day Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 35 Past Days + Today + 6 Future Days Matrix */}
        <section
          aria-labelledby="history-matrix-heading"
          className="lg:col-span-7 rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2
                id="history-matrix-heading"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2"
              >
                <CalendarDays className="w-4 h-4 text-brand-accent" aria-hidden="true" />
                <span>Matriks Riwayat &amp; Jadwal (42 Hari)</span>
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Klik tanggal mana saja untuk melihat capaian hari lalu atau rencana hari setelahnya.
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {[
                { label: 'Kemarin', iso: yesterdayIso },
                { label: 'Hari Ini', iso: todayIso },
                { label: 'Besok', iso: tomorrowIso },
              ].map((jump) => {
                const active = selectedDateIso === jump.iso;
                return (
                  <button
                    key={jump.iso}
                    type="button"
                    onClick={() => setSelectedDateIso(jump.iso)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-brand-soft text-brand-accent font-semibold'
                        : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {jump.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7-Column Calendar Grid */}
          <div
            className="grid grid-cols-7 gap-2"
            role="grid"
            aria-label="Kalender produktivitas 35 hari lalu hingga 6 hari ke depan"
          >
            {history.days.map((day) => {
              const isSelected = day.date === selectedDateIso;
              const hasReflection = Boolean(safeReflections[day.date]?.note);
              const futureScheduledCount = day.scheduledTasks.length;

              let tileClasses =
                'bg-neutral-50 dark:bg-neutral-900/70 border-neutral-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400';

              if (day.isFuture) {
                tileClasses =
                  futureScheduledCount > 0
                    ? 'bg-blue-50/50 dark:bg-sky-950/25 border-dashed border-blue-300/80 dark:border-sky-800/70 text-neutral-800 dark:text-neutral-200'
                    : 'bg-neutral-50/50 dark:bg-neutral-900/35 border-dashed border-neutral-200 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500';
              } else if (day.intensityLevel === 4) {
                tileClasses =
                  'bg-brand-gradient border-transparent text-white shadow-xs';
              } else if (day.intensityLevel === 3) {
                tileClasses =
                  'bg-blue-500/80 dark:bg-sky-500/70 border-blue-500/30 text-white';
              } else if (day.intensityLevel === 2) {
                tileClasses =
                  'bg-blue-200/75 dark:bg-sky-800/60 border-blue-300/70 dark:border-sky-700/60 text-neutral-900 dark:text-neutral-50';
              } else if (day.intensityLevel === 1) {
                tileClasses =
                  'bg-blue-50 dark:bg-sky-950/60 border-blue-200 dark:border-sky-900/70 text-neutral-800 dark:text-neutral-200';
              }

              return (
                <motion.button
                  key={day.date}
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setSelectedDateIso(day.date)}
                  aria-label={`${formatDayHeaderID(day.date)}, skor ${day.productivityScore} dari 100, ${day.completedTasks.length} tugas selesai`}
                  aria-pressed={isSelected}
                  className={`relative min-h-[54px] sm:min-h-[60px] p-1.5 rounded-xl border flex flex-col items-center justify-between transition-shadow cursor-pointer ${tileClasses} ${
                    isSelected
                      ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-sky-400 dark:ring-offset-[#101522]'
                      : ''
                  }`}
                >
                  <span className="text-[10px] opacity-80 leading-none">
                    {day.isToday ? 'Hari Ini' : day.shortLabel}
                  </span>
                  <span className="text-xs sm:text-sm font-bold font-mono-num leading-none">
                    {day.dayNumber}
                  </span>
                  <span className="text-[10px] font-mono-num leading-none opacity-90">
                    {day.isFuture
                      ? futureScheduledCount > 0
                        ? `${futureScheduledCount} jdw`
                        : '—'
                      : day.productivityScore > 0
                        ? `${day.productivityScore}`
                        : '0'}
                  </span>
                  {hasReflection && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-400"
                    />
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Intensity Legend */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
            <div className="flex items-center gap-1.5">
              <span>Intensitas riwayat:</span>
              <span>Rendah</span>
              <span className="w-3 h-3 rounded bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700" aria-hidden="true" />
              <span className="w-3 h-3 rounded bg-blue-50 dark:bg-sky-950/60 border border-blue-200 dark:border-sky-900" aria-hidden="true" />
              <span className="w-3 h-3 rounded bg-blue-200/80 dark:bg-sky-800/60" aria-hidden="true" />
              <span className="w-3 h-3 rounded bg-blue-500/80 dark:bg-sky-500/70" aria-hidden="true" />
              <span className="w-3 h-3 rounded bg-brand-gradient" aria-hidden="true" />
              <span>Tinggi</span>
            </div>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border border-dashed border-blue-400 dark:border-sky-700" aria-hidden="true" />
              <span>Garis putus-putus = jadwal mendatang</span>
            </span>
          </div>
        </section>

        {/* Right: Selected Day Detail Inspector & Daily Reflection */}
        <section
          aria-labelledby="day-inspector-heading"
          className="lg:col-span-5 rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedDay.date}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-100 dark:border-neutral-800/80">
                <div>
                  <div className="text-[11px] font-semibold text-brand-accent">
                    {selectedDay.isToday
                      ? 'Aktivitas Hari Ini'
                      : selectedDay.isFuture
                        ? `Pratinjau Jadwal · ${formatShortDateID(selectedDay.date, todayIso)}`
                        : `Riwayat Produktivitas · ${formatShortDateID(selectedDay.date, todayIso)}`}
                  </div>
                  <h2
                    id="day-inspector-heading"
                    className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-50 mt-0.5"
                  >
                    {formatDayHeaderID(selectedDay.date)}
                  </h2>
                </div>

                {!selectedDay.isFuture && (
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Skor Hari
                    </div>
                    <div className="text-xl font-bold font-mono-num text-brand-gradient">
                      {selectedDay.productivityScore}
                      <span className="text-xs font-normal text-neutral-400">/100</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Day Numbers */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-neutral-50 dark:bg-neutral-900/70 p-2.5">
                  <div className="text-base font-bold font-mono-num text-neutral-900 dark:text-neutral-50">
                    {selectedDay.isFuture
                      ? selectedDay.scheduledTasks.length
                      : selectedDay.completedTasks.length}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {selectedDay.isFuture ? 'Tugas Terjadwal' : 'Tugas Tuntas'}
                  </div>
                </div>
                <div className="rounded-xl bg-neutral-50 dark:bg-neutral-900/70 p-2.5">
                  <div className="text-base font-bold font-mono-num text-neutral-900 dark:text-neutral-50">
                    {selectedDay.completedHabits.length}/{selectedDay.scheduledHabits.length}
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Kebiasaan
                  </div>
                </div>
                <div className="rounded-xl bg-neutral-50 dark:bg-neutral-900/70 p-2.5">
                  <div className="text-base font-bold font-mono-num text-brand-accent">
                    {selectedDay.focusMinutes}m
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Waktu Fokus
                  </div>
                </div>
              </div>

              {/* Tasks on this day */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand-accent" aria-hidden="true" />
                  <span>
                    {selectedDay.isFuture
                      ? 'Rencana Tugas Terjadwal'
                      : 'Tugas yang Diselesaikan'}
                  </span>
                </h3>

                {(() => {
                  const list = selectedDay.isFuture
                    ? selectedDay.scheduledTasks
                    : selectedDay.completedTasks;

                  if (list.length === 0) {
                    return (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 py-2">
                        {selectedDay.isFuture
                          ? 'Belum ada tugas yang dijadwalkan untuk tanggal ini.'
                          : 'Belum ada tugas yang tercatat selesai pada tanggal ini.'}
                      </p>
                    );
                  }

                  return (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {list.map((t) => {
                        const cat = categoryMap.get(t.categoryId);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => onSelectTask?.(t)}
                            className="w-full text-left px-3 py-2 rounded-xl border border-neutral-200/70 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900/60 transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate">
                              {t.title}
                            </div>
                            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                              {cat?.name ?? 'Personal'} · Prioritas {PRIORITY_LABELS[t.priority]}
                              {isValidTimeHHMM(t.dueTime) ? ` · ${t.dueTime}` : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Habits & Focus on this day */}
              {(selectedDay.completedHabits.length > 0 || selectedDay.focusSessions.length > 0) && (
                <div className="space-y-1.5 pt-2 border-t border-neutral-100 dark:border-neutral-800/80 text-xs">
                  {selectedDay.completedHabits.length > 0 && (
                    <p className="text-neutral-600 dark:text-neutral-300">
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                        Kebiasaan terjaga:
                      </span>{' '}
                      {selectedDay.completedHabits.map((h) => h.title).join(' · ')}
                    </p>
                  )}
                  {selectedDay.focusSessions.length > 0 && (
                    <p className="text-neutral-600 dark:text-neutral-300 flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-brand-accent shrink-0" aria-hidden="true" />
                      <span>
                        {selectedDay.focusSessions.length} sesi fokus (
                        {formatMinutesCompact(selectedDay.focusMinutes)})
                      </span>
                    </p>
                  )}
                </div>
              )}

              {/* Daily Mood & Reflection Note */}
              <form
                onSubmit={handleSubmitReflection}
                className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="daily-reflection-note"
                    className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1.5"
                  >
                    <NotebookPen className="w-3.5 h-3.5 text-brand-accent" aria-hidden="true" />
                    <span>Refleksi &amp; Kondisi Hari Ini</span>
                  </label>
                  {reflectionSavedFeedback && (
                    <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      Tersimpan
                    </span>
                  )}
                </div>

                <div
                  className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
                  role="radiogroup"
                  aria-label="Pilih suasana energi harian"
                >
                  {MOOD_OPTIONS.map((m) => {
                    const active = moodDraft === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setMoodDraft(m)}
                        className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-brand-soft text-brand-accent border border-blue-200 dark:border-sky-800/70 font-semibold'
                            : 'border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                        }`}
                      >
                        {MOOD_LABELS[m]}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  id="daily-reflection-note"
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Catat hal penting, pelajaran, atau pencapaian pada tanggal ini..."
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />

                <div className="flex justify-end">
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-brand-gradient bg-brand-gradient-hover text-white text-xs font-semibold cursor-pointer shadow-xs"
                  >
                    Simpan Refleksi
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </AnimatePresence>
        </section>
      </div>

      {/* Activity Chart (7 or 14 days clickable) + Area Balance Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="weekly-chart-heading"
          className="lg:col-span-7 rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2
                id="weekly-chart-heading"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
              >
                Grafik Aktivitas Harian
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Klik batang hari untuk memeriksa detailnya di Inspektor Hari
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800"
                role="tablist"
                aria-label="Rentang grafik harian"
              >
                {([7, 14] as const).map((days) => {
                  const active = chartDays === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setChartDays(days)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-[#1B2234] text-neutral-900 dark:text-neutral-50 shadow-xs'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                      }`}
                    >
                      {days} Hari
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 text-xs text-neutral-600 dark:text-neutral-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-brand-gradient" aria-hidden="true" />
                  Tugas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-neutral-400 dark:bg-neutral-500" aria-hidden="true" />
                  Kebiasaan
                </span>
              </div>
            </div>
          </div>

          {hasAnyChartActivity ? (
            <div
              className={`grid gap-1.5 sm:gap-2.5 h-52 items-end pt-6 ${
                chartDays === 14 ? 'grid-cols-14' : 'grid-cols-7'
              }`}
              style={{
                gridTemplateColumns: `repeat(${chartDays}, minmax(0, 1fr))`,
              }}
            >
              {extendedPoints.map((pt) => {
                const taskRatio = pt.tasksCompleted / maxDailyActivity;
                const habitRatio = pt.habitsCompleted / maxDailyActivity;
                const isToday = pt.date === todayIso;
                const isSelected = pt.date === selectedDateIso;

                return (
                  <button
                    key={pt.date}
                    type="button"
                    onClick={() => setSelectedDateIso(pt.date)}
                    aria-label={`${pt.label}: ${pt.tasksCompleted} tugas, ${pt.habitsCompleted} kebiasaan, ${pt.focusMinutes} menit fokus`}
                    className={`flex flex-col items-center h-full justify-end rounded-xl p-1 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-brand-soft/80'
                        : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/50'
                    }`}
                  >
                    <div className="text-[10px] sm:text-[11px] font-mono-num text-neutral-500 dark:text-neutral-400 mb-1.5">
                      {pt.tasksCompleted + pt.habitsCompleted}
                    </div>

                    <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 flex-1 max-h-36">
                      <div className="w-2 sm:w-3.5 h-full flex items-end">
                        <motion.div
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: Math.max(pt.tasksCompleted > 0 ? 0.08 : 0, taskRatio) }}
                          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                          style={{ transformOrigin: 'bottom' }}
                          className="w-full h-full rounded-t-sm bg-brand-gradient"
                        />
                      </div>
                      <div className="w-2 sm:w-3.5 h-full flex items-end">
                        <motion.div
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: Math.max(pt.habitsCompleted > 0 ? 0.08 : 0, habitRatio) }}
                          transition={{ duration: 0.32, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                          style={{ transformOrigin: 'bottom' }}
                          className="w-full h-full rounded-t-sm bg-neutral-300 dark:bg-neutral-600"
                        />
                      </div>
                    </div>

                    <span
                      className={`mt-2 text-[10px] font-mono-num truncate max-w-full ${
                        isToday
                          ? 'font-bold text-brand-gradient'
                          : isSelected
                            ? 'font-semibold text-brand-accent'
                            : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {chartDays === 14 ? pt.date.slice(8) : pt.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center">
              <BarChart3 className="w-8 h-8 text-neutral-400 mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                Belum ada aktivitas tercatat pada rentang ini
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Selesaikan tugas atau tandai kebiasaan untuk melihat grafik produktivitas Anda.
              </p>
            </div>
          )}
        </section>

        {/* Area Balance & Target Attainment + Precision Radial SVG */}
        <section
          aria-labelledby="category-balance-heading"
          className="lg:col-span-5 rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 space-y-5"
        >
          <div>
            <h2
              id="category-balance-heading"
              className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
            >
              Peta Keseimbangan Area
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Pencapaian target mingguan &amp; distribusi fokus tiap area aktivitas
            </p>
          </div>

          {radarCount >= 3 && (
            <div className="flex justify-center py-1">
              <svg
                viewBox="0 0 220 220"
                className="w-52 h-52 overflow-visible"
                role="img"
                aria-label="Grafik radar pencapaian target mingguan area aktivitas"
              >
                {[0.33, 0.66, 1].map((ring) => (
                  <circle
                    key={ring}
                    cx={cx}
                    cy={cy}
                    r={maxR * ring}
                    fill="none"
                    stroke="currentColor"
                    strokeDasharray={ring < 1 ? '3 3' : undefined}
                    className="text-neutral-200 dark:text-neutral-800"
                    strokeWidth={1}
                  />
                ))}

                {radarVertices.map((v) => (
                  <line
                    key={v.item.categoryId}
                    x1={cx}
                    y1={cy}
                    x2={v.outerX}
                    y2={v.outerY}
                    stroke="currentColor"
                    className="text-neutral-200 dark:text-neutral-800"
                    strokeWidth={1}
                  />
                ))}

                <polygon
                  points={polygonPoints}
                  fill="var(--grad-via)"
                  fillOpacity={0.18}
                  stroke="var(--grad-via)"
                  strokeWidth={2}
                  strokeLinejoin="round"
                />

                {radarVertices.map((v) => (
                  <g key={`pt-${v.item.categoryId}`}>
                    <circle
                      cx={v.x}
                      cy={v.y}
                      r={4}
                      fill={v.item.accentHex}
                      stroke="white"
                      strokeWidth={1.5}
                    />
                    <text
                      x={v.labelX}
                      y={v.labelY}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-neutral-600 dark:fill-neutral-300 text-[10px] font-medium"
                    >
                      {v.item.name.length > 11
                        ? `${v.item.name.slice(0, 10)}…`
                        : v.item.name}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          )}

          <div className="space-y-4">
            {analytics.categoryBreakdown.map((item) => {
              const targetPct = Math.round(item.targetProgressRatio * 100);

              return (
                <div key={item.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-medium text-neutral-900 dark:text-neutral-100 inline-flex items-center gap-2 min-w-0">
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${item.accentHex}18`,
                          color: item.accentHex,
                        }}
                        aria-hidden="true"
                      >
                        <AreaIcon
                          iconKey={item.iconKey}
                          categoryId={item.categoryId}
                          className="w-3.5 h-3.5"
                        />
                      </span>
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0">
                      {item.completedThisWeek}/{item.weeklyTarget} mgg ({targetPct}%)
                      {item.focusMinutesWeek > 0 ? ` · ${item.focusMinutesWeek}m` : ''}
                    </span>
                  </div>

                  <div className="h-2 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: item.targetProgressRatio }}
                      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        transformOrigin: 'left',
                        backgroundColor: item.accentHex,
                      }}
                      className="h-full w-full rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Real Achievement Milestones Strip */}
      <section
        aria-labelledby="milestones-heading"
        className="rounded-2xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              id="milestones-heading"
              className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2"
            >
              <Award className="w-4 h-4 text-brand-accent" aria-hidden="true" />
              <span>Pencapaian Konsistensi Anda</span>
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Terbuka otomatis berdasarkan catatan tugas, kebiasaan, dan sesi fokus nyata Anda
            </p>
          </div>
          <span className="text-xs font-mono-num font-semibold text-brand-accent shrink-0">
            {milestones.filter((m) => m.unlocked).length}/{milestones.length} tercapai
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {milestones.map((m) => (
            <motion.div
              key={m.title}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className={`rounded-xl border p-3.5 transition-colors ${
                m.unlocked
                  ? 'border-blue-200/90 dark:border-sky-900/60 bg-brand-soft/60'
                  : 'border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  {m.title}
                </span>
                {m.unlocked ? (
                  <Sparkles className="w-3.5 h-3.5 text-brand-accent shrink-0" aria-hidden="true" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
                )}
              </div>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-300 mt-1">
                {m.detail}
              </p>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
};
