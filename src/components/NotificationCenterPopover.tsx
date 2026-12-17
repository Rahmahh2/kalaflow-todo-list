import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlarmClock,
  Bell,
  BellRing,
  Check,
  Clock,
  Play,
  Settings as SettingsIcon,
  Sparkles,
  X,
} from 'lucide-react';
import type { Category, ScheduledNotificationItem } from '../types/productivity';
import type { BrowserNotificationPermissionState } from '../utils/notifications';

interface NotificationCenterPopoverProps {
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  dueNotifications: ScheduledNotificationItem[];
  upcomingNotifications: ScheduledNotificationItem[];
  categories: Category[];
  notificationsEnabled: boolean;
  permissionState: BrowserNotificationPermissionState;
  onRequestPermission: () => void;
  onTestNotification: () => void;
  onCompleteSource: (item: ScheduledNotificationItem) => void;
  onSnooze: (item: ScheduledNotificationItem, minutes: number) => void;
  onDismiss: (notifId: string) => void;
  onDismissAll: () => void;
  onFocusTask: (taskId: string) => void;
  onOpenSettings: () => void;
}

export const NotificationCenterPopover: React.FC<NotificationCenterPopoverProps> = ({
  open,
  onToggleOpen,
  onClose,
  dueNotifications,
  upcomingNotifications,
  categories,
  notificationsEnabled,
  permissionState,
  onRequestPermission,
  onTestNotification,
  onCompleteSource,
  onSnooze,
  onDismiss,
  onDismissAll,
  onFocusTask,
  onOpenSettings,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose]);

  const dueCount = dueNotifications.length;

  return (
    <div ref={containerRef} className="relative">
      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        onClick={onToggleOpen}
        aria-label={`Pusat Notifikasi${dueCount > 0 ? ` (${dueCount} pengingat aktif)` : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
          open
            ? 'bg-brand-soft text-brand-accent'
            : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
        }`}
      >
        {dueCount > 0 ? <BellRing className="w-4 h-4 text-brand-accent" /> : <Bell className="w-4 h-4" />}
        {dueCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-gradient text-white text-[10px] font-bold font-mono-num flex items-center justify-center shadow-xs">
            {dueCount > 9 ? '9+' : dueCount}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-label="Pusat notifikasi dan pengingat jadwal"
            className="fixed sm:absolute right-3 sm:right-0 top-[58px] sm:top-[calc(100%+8px)] w-[calc(100vw-1.5rem)] sm:w-[390px] max-h-[78vh] rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] shadow-2xl overflow-hidden flex flex-col z-50"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  Notifikasi &amp; Pengingat
                </h2>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {notificationsEnabled
                    ? 'Pengingat jadwal otomatis aktif'
                    : 'Pengingat otomatis dijeda di pengaturan'}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {dueCount > 0 && (
                  <button
                    type="button"
                    onClick={onDismissAll}
                    className="px-2 py-1 rounded-lg text-[11px] font-medium text-brand-accent hover:bg-brand-soft cursor-pointer"
                  >
                    Tandai Dibaca
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  aria-label="Pengaturan notifikasi"
                  className="min-w-[32px] min-h-[32px] rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
                >
                  <SettingsIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Browser Permission & Test Strip */}
            <div className="px-4 py-2.5 bg-neutral-50/90 dark:bg-neutral-900/60 border-b border-neutral-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-neutral-600 dark:text-neutral-300">
                {permissionState === 'granted'
                  ? 'Notifikasi browser: Aktif'
                  : permissionState === 'denied'
                    ? 'Notifikasi browser diblokir peramban'
                    : permissionState === 'unsupported'
                      ? 'Notifikasi dalam aplikasi aktif'
                      : 'Aktifkan notifikasi desktop/peramban'}
              </span>
              <div className="flex items-center gap-1.5">
                {permissionState === 'default' && (
                  <button
                    type="button"
                    onClick={onRequestPermission}
                    className="px-2.5 py-1 rounded-lg bg-brand-gradient text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Izinkan
                  </button>
                )}
                <button
                  type="button"
                  onClick={onTestNotification}
                  className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#101522] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer whitespace-nowrap"
                >
                  Tes Notifikasi
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {/* Active Due Alerts */}
              {dueCount > 0 && (
                <div className="p-3 space-y-2">
                  <p className="px-1 text-[11px] font-semibold text-brand-accent">
                    Pengingat Jatuh Tempo ({dueCount})
                  </p>
                  {dueNotifications.map((item) => {
                    const cat = categoryMap.get(item.categoryId);
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-blue-200/80 dark:border-sky-900/50 bg-brand-soft/60 p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-300">
                              <span
                                className="w-1.5 h-1.5 rounded-xs shrink-0"
                                style={{ backgroundColor: cat?.accentHex ?? '#2563EB' }}
                              />
                              <span>{cat?.name ?? 'Personal'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num font-semibold text-brand-accent">
                                {item.scheduledTime}
                              </span>
                              <span>·</span>
                              <span>{item.sourceType === 'habit' ? 'Kebiasaan' : 'Tugas'}</span>
                            </div>
                            <p className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-50 mt-0.5 leading-snug">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-neutral-600 dark:text-neutral-300 mt-0.5">
                              {item.subtitle}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDismiss(item.id)}
                            aria-label={`Tutup pengingat ${item.title}`}
                            className="w-7 h-7 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onCompleteSource(item)}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-brand-gradient text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Selesai</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSnooze(item, 10)}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#101522] text-[11px] font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <AlarmClock className="w-3 h-3" />
                            <span>Tunda 10m</span>
                          </button>
                          {item.sourceType === 'task' && (
                            <button
                              type="button"
                              onClick={() => {
                                onFocusTask(item.sourceId);
                                onClose();
                              }}
                              className="min-h-[30px] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#101522] text-[11px] font-medium text-brand-accent inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Fokus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Upcoming Timed Schedule Today */}
              <div className="p-3 space-y-2">
                <p className="px-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                  Jadwal Pengingat Mendatang Hari Ini ({upcomingNotifications.length})
                </p>
                {upcomingNotifications.length > 0 ? (
                  <div className="space-y-1">
                    {upcomingNotifications.map((item) => {
                      const cat = categoryMap.get(item.categoryId);
                      return (
                        <div
                          key={item.id}
                          className="px-2.5 py-2 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-900/60 flex items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                              {cat?.name ?? 'Personal'} · {item.subtitle}
                            </p>
                          </div>
                          <span className="text-xs font-mono-num font-semibold text-brand-accent inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {item.scheduledTime}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : dueCount === 0 ? (
                  <div className="py-6 text-center px-3">
                    <Sparkles className="w-6 h-6 text-brand-accent opacity-80 mx-auto mb-2" aria-hidden="true" />
                    <p className="text-xs font-medium text-neutral-700 dark:text-neutral-200">
                      Semua pengingat jadwal hari ini sudah beres
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Tambahkan jam pada tugas atau kebiasaan untuk menerima pengingat otomatis.
                    </p>
                  </div>
                ) : (
                  <p className="px-2 py-2 text-[11px] text-neutral-400 dark:text-neutral-500">
                    Tidak ada jadwal pengingat tersisa setelah ini hari ini.
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
