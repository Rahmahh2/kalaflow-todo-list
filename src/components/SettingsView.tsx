import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  BellRing,
  Download,
  KeyRound,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sliders,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  GradientThemeId,
  UserProfile,
  UserRoleId,
  UserSettings,
  WorkspacePayload,
} from '../types/productivity';
import { clampFocusMinutes, REMINDER_OFFSET_OPTIONS } from '../utils/productivity';
import type { BrowserNotificationPermissionState } from '../utils/notifications';
import { GRADIENT_THEMES } from '../utils/theme';

interface SettingsViewProps {
  user: UserProfile;
  settings: UserSettings;
  workspace: WorkspacePayload;
  completedTasksCount: number;
  notificationPermission: BrowserNotificationPermissionState;
  onRequestNotificationPermission: () => void;
  onTestNotification: () => void;
  onSaveProfile: (payload: { name: string; role: UserRoleId; bio: string }) => Promise<void>;
  onUpdateSettings: (updates: Partial<UserSettings>) => Promise<void>;
  onChangePassword: (payload: { currentPassword: string; newPassword: string }) => Promise<void>;
  onClearCompletedTasks: () => void;
  onResetStarterData: () => Promise<void>;
  onLogout: () => Promise<void>;
}

const ROLE_OPTIONS: UserRoleId[] = ['Multi-Peran', 'Mahasiswa', 'Pekerja', 'Freelancer'];

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  settings,
  workspace,
  completedTasksCount,
  notificationPermission,
  onRequestNotificationPermission,
  onTestNotification,
  onSaveProfile,
  onUpdateSettings,
  onChangePassword,
  onClearCompletedTasks,
  onResetStarterData,
  onLogout,
}) => {
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState<UserRoleId>(user.role);
  const [bio, setBio] = useState(user.bio);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [focusDefaultDraft, setFocusDefaultDraft] = useState(
    String(settings.defaultFocusMinutes)
  );

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [confirmReset, setConfirmReset] = useState(false);

  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'U';

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileFeedback(null);
    if (name.trim().length < 2) {
      setProfileError('Nama lengkap minimal 2 karakter.');
      return;
    }
    setProfileSaving(true);
    try {
      await onSaveProfile({ name: name.trim(), role, bio: bio.trim() });
      setProfileFeedback('Profil berhasil diperbarui.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordFeedback(null);

    if (!currentPassword || !newPassword) {
      setPasswordError('Isi kata sandi saat ini dan kata sandi baru.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setPasswordSaving(true);
    try {
      await onChangePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordFeedback('Kata sandi berhasil diperbarui.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleApplyDefaultFocus = () => {
    const mins = clampFocusMinutes(Number(focusDefaultDraft) || settings.defaultFocusMinutes);
    setFocusDefaultDraft(String(mins));
    onUpdateSettings({ defaultFocusMinutes: mins });
  };

  const handleExportJson = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      user: { name: user.name, email: user.email, role: user.role },
      workspace,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kalaflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
            Pengaturan Akun & Workspace
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            Atur profil pribadi, tema gradasi warna, target produktivitas, dan durasi timer.
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onLogout}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-amber-300 dark:border-amber-800/70 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar Akun</span>
        </motion.button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Profile + Security */}
        <div className="lg:col-span-7 space-y-6">
          {/* Profile Form */}
          <section
            aria-labelledby="settings-profile-heading"
            className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 sm:p-6"
          >
            <div className="flex items-center gap-4 pb-5 border-b border-neutral-100 dark:border-neutral-800">
              <div
                className="w-14 h-14 rounded-2xl bg-brand-gradient text-white flex items-center justify-center text-lg font-bold shrink-0 shadow-sm"
                aria-hidden="true"
              >
                {initials}
              </div>
              <div className="min-w-0">
                <h2
                  id="settings-profile-heading"
                  className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2"
                >
                  <UserIcon className="w-4 h-4 text-brand-accent" />
                  <span>Profil Pengguna</span>
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                  {user.email} · {user.isDemo ? 'Akun Demo Tamu' : 'Akun Pribadi'}
                </p>
              </div>
            </div>

            <form onSubmit={handleProfileSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="settings-name"
                    className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="settings-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-role"
                    className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5"
                  >
                    Peran Aktivitas
                  </label>
                  <select
                    id="settings-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRoleId)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35 cursor-pointer"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="settings-bio"
                  className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5"
                >
                  Catatan atau Fokus Pribadi
                </label>
                <textarea
                  id="settings-bio"
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Contoh: Fokus menyelesaikan skripsi dan menjaga olahraga rutin."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />
              </div>

              {profileError && (
                <p role="alert" className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  {profileError}
                </p>
              )}
              {profileFeedback && (
                <p role="status" className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {profileFeedback}
                </p>
              )}

              <div className="flex justify-end">
                <motion.button
                  type="submit"
                  disabled={profileSaving}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-brand-gradient bg-brand-gradient-hover text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 shadow-xs"
                >
                  <Save className="w-4 h-4" />
                  <span>{profileSaving ? 'Menyimpan...' : 'Simpan Profil'}</span>
                </motion.button>
              </div>
            </form>
          </section>

          {/* Security: Password Change */}
          <section
            aria-labelledby="settings-security-heading"
            className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 sm:p-6"
          >
            <h2
              id="settings-security-heading"
              className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2"
            >
              <KeyRound className="w-4 h-4 text-brand-accent" />
              <span>Keamanan Kata Sandi</span>
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              {user.isDemo
                ? 'Akun demo tamu tidak memakai kata sandi tetap. Daftar akun pribadi untuk mengubah kata sandi.'
                : 'Perbarui kata sandi Anda secara berkala untuk melindungi akses workspace.'}
            </p>

            {!user.isDemo && (
              <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="settings-current-pass"
                    className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1"
                  >
                    Kata Sandi Saat Ini
                  </label>
                  <input
                    id="settings-current-pass"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full min-h-[40px] px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="settings-new-pass"
                      className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1"
                    >
                      Kata Sandi Baru
                    </label>
                    <input
                      id="settings-new-pass"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="w-full min-h-[40px] px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="settings-confirm-pass"
                      className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1"
                    >
                      Konfirmasi Sandi Baru
                    </label>
                    <input
                      id="settings-confirm-pass"
                      type="password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="w-full min-h-[40px] px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                  </div>
                </div>

                {passwordError && (
                  <p role="alert" className="text-xs font-medium text-amber-600 dark:text-amber-400">
                    {passwordError}
                  </p>
                )}
                {passwordFeedback && (
                  <p role="status" className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {passwordFeedback}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={passwordSaving}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs sm:text-sm font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer disabled:opacity-60"
                  >
                    {passwordSaving ? 'Memperbarui...' : 'Ubah Kata Sandi'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>

        {/* Right Column: Gradient Appearance + Productivity Preferences + Data */}
        <div className="lg:col-span-5 space-y-6">
          {/* Appearance & Gradient Theme Picker */}
          <section
            aria-labelledby="settings-theme-heading"
            className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2
                id="settings-theme-heading"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2"
              >
                <Palette className="w-4 h-4 text-brand-accent" />
                <span>Tampilan & Gradasi</span>
              </h2>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    theme: settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {settings.theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5" />
                    <span>Mode Terang</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" />
                    <span>Mode Gelap</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-2.5" role="radiogroup" aria-label="Pilih tema gradasi warna">
              {(Object.keys(GRADIENT_THEMES) as GradientThemeId[]).map((id) => {
                const meta = GRADIENT_THEMES[id];
                const active = settings.gradientTheme === id;
                return (
                  <motion.button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => onUpdateSettings({ gradientTheme: id })}
                    style={
                      active
                        ? {
                            borderColor: meta.via,
                            backgroundColor:
                              settings.theme === 'dark' ? meta.softBgDark : meta.softBgLight,
                          }
                        : undefined
                    }
                    className={`w-full p-3 rounded-xl border text-left transition-all flex items-center gap-3.5 cursor-pointer ${
                      active
                        ? 'shadow-xs'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
                    }`}
                  >
                    <span
                      className="w-10 h-10 rounded-xl shrink-0 shadow-xs"
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${meta.from}, ${meta.via}, ${meta.to})`,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                        {meta.name}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        {meta.description}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </section>

          {/* Productivity Preferences */}
          <section
            aria-labelledby="settings-prefs-heading"
            className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 sm:p-6 space-y-4"
          >
            <h2
              id="settings-prefs-heading"
              className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2"
            >
              <Sliders className="w-4 h-4 text-brand-accent" />
              <span>Preferensi Produktivitas</span>
            </h2>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="settings-daily-goal" className="font-medium text-neutral-700 dark:text-neutral-300">
                  Target Tugas Harian
                </label>
                <span className="font-mono-num font-semibold text-brand-accent">
                  {settings.dailyTaskGoal} tugas/hari
                </span>
              </div>
              <input
                id="settings-daily-goal"
                type="range"
                min={1}
                max={15}
                value={settings.dailyTaskGoal}
                onChange={(e) =>
                  onUpdateSettings({ dailyTaskGoal: Number(e.target.value) })
                }
                style={{ accentColor: 'var(--grad-via)' }}
                className="w-full cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settings-focus-default"
                  className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5"
                >
                  Durasi Fokus Default (mnt)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="settings-focus-default"
                    type="number"
                    min={1}
                    max={180}
                    value={focusDefaultDraft}
                    onChange={(e) => setFocusDefaultDraft(e.target.value)}
                    onBlur={handleApplyDefaultFocus}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs sm:text-sm font-mono-num text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                  <button
                    type="button"
                    onClick={handleApplyDefaultFocus}
                    className="min-h-[40px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 shrink-0 cursor-pointer"
                  >
                    Set
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="settings-week-start"
                  className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5"
                >
                  Awal Minggu
                </label>
                <select
                  id="settings-week-start"
                  value={settings.weekStartsOn}
                  onChange={(e) =>
                    onUpdateSettings({
                      weekStartsOn: e.target.value as 'monday' | 'sunday',
                    })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 cursor-pointer"
                >
                  <option value="monday">Senin</option>
                  <option value="sunday">Minggu</option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer">
              <span className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                Putar nada lembut saat timer fokus selesai
              </span>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) =>
                  onUpdateSettings({ soundEnabled: e.target.checked })
                }
                style={{ accentColor: 'var(--grad-via)' }}
                className="w-4 h-4 rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                Siapkan istirahat 5 mnt otomatis setelah fokus
              </span>
              <input
                type="checkbox"
                checked={settings.pomodoroAutoBreak}
                onChange={(e) =>
                  onUpdateSettings({ pomodoroAutoBreak: e.target.checked })
                }
                style={{ accentColor: 'var(--grad-via)' }}
                className="w-4 h-4 rounded cursor-pointer"
              />
            </label>
          </section>

          {/* Scheduled Notifications Settings */}
          <section
            aria-labelledby="settings-notif-heading"
            className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 sm:p-6 space-y-4"
          >
            <h2
              id="settings-notif-heading"
              className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2"
            >
              <BellRing className="w-4 h-4 text-brand-accent" />
              <span>Notifikasi &amp; Pengingat Jadwal</span>
            </h2>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300">
                Aktifkan pengingat otomatis sesuai jam jadwal
              </span>
              <input
                type="checkbox"
                checked={settings.notificationsEnabled}
                onChange={(e) =>
                  onUpdateSettings({ notificationsEnabled: e.target.checked })
                }
                style={{ accentColor: 'var(--grad-via)' }}
                className="w-4 h-4 rounded cursor-pointer"
              />
            </label>

            <div>
              <label
                htmlFor="settings-default-reminder"
                className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5"
              >
                Pengingat Bawaan Tugas Berwaktu
              </label>
              <select
                id="settings-default-reminder"
                value={String(settings.defaultReminderMinutes)}
                onChange={(e) =>
                  onUpdateSettings({ defaultReminderMinutes: Number(e.target.value) })
                }
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 cursor-pointer"
              >
                {REMINDER_OFFSET_OPTIONS.filter((o) => o.value !== null).map((opt) => (
                  <option key={String(opt.value)} value={String(opt.value)}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-neutral-800 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-neutral-600 dark:text-neutral-300">
                Status Izin Browser:{' '}
                <strong className="text-neutral-900 dark:text-neutral-100">
                  {notificationPermission === 'granted'
                    ? 'Diizinkan'
                    : notificationPermission === 'denied'
                      ? 'Diblokir'
                      : notificationPermission === 'unsupported'
                        ? 'Tidak Didukung'
                        : 'Belum Diminta'}
                </strong>
              </div>
              <div className="flex items-center gap-2">
                {notificationPermission === 'default' && (
                  <button
                    type="button"
                    onClick={onRequestNotificationPermission}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-brand-gradient text-white text-xs font-semibold cursor-pointer"
                  >
                    Izinkan Notifikasi
                  </button>
                )}
                <button
                  type="button"
                  onClick={onTestNotification}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#101522] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
                >
                  Kirim Tes Notifikasi
                </button>
              </div>
            </div>
          </section>

          {/* Data Management */}
          <section
            aria-label="Pengelolaan data"
            className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 sm:p-6 space-y-2.5"
          >
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 mb-3">
              Kelola Data Workspace
            </h2>

            <button
              type="button"
              onClick={handleExportJson}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-200 flex items-center justify-between cursor-pointer"
            >
              <span>Unduh Cadangan Data (JSON)</span>
              <Download className="w-4 h-4 text-neutral-400" />
            </button>

            <button
              type="button"
              disabled={completedTasksCount === 0}
              onClick={onClearCompletedTasks}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-45 text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-200 flex items-center justify-between cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Bersihkan Tugas Selesai ({completedTasksCount})</span>
              <Trash2 className="w-4 h-4 text-neutral-400" />
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-200 flex items-center justify-between cursor-pointer"
              >
                <span>Pulihkan Data Contoh Awal</span>
                <RotateCcw className="w-4 h-4 text-neutral-400" />
              </button>
            ) : (
              <div className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2">
                <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">
                  Yakin ingin mengganti daftar saat ini dengan data contoh awal?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onResetStarterData();
                      setConfirmReset(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium cursor-pointer"
                  >
                    Ya, Pulihkan
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
