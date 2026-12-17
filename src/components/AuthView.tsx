import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Flame,
  Lock,
  Mail,
  Moon,
  Sun,
  Timer,
  User,
  Eye,
  EyeOff,
} from 'lucide-react';
import { UserRoleId } from '../types/productivity';
import {
  AuthSessionResponse,
  loginAccount,
  loginDemoAccount,
  registerAccount,
} from '../utils/api';
import { BrandLogo } from './BrandLogo';

interface AuthViewProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (session: AuthSessionResponse) => void;
}

const ROLE_OPTIONS: UserRoleId[] = ['Multi-Peran', 'Mahasiswa', 'Pekerja', 'Freelancer'];

export const AuthView: React.FC<AuthViewProps> = ({
  isDark,
  onToggleTheme,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRoleId>('Multi-Peran');
  const [includeStarterData, setIncludeStarterData] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Nama lengkap minimal 2 karakter.');
        return;
      }
      if (!email.trim()) {
        setError('Email wajib diisi.');
        return;
      }
      if (password.length < 8) {
        setError('Kata sandi minimal 8 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    } else {
      if (!email.trim() || !password) {
        setError('Masukkan email dan kata sandi Anda.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const session =
        mode === 'register'
          ? await registerAccount({
              name,
              email,
              password,
              role,
              includeStarterData,
            })
          : await loginAccount({ email, password });

      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses akun.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const session = await loginDemoAccount();
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka mode demo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#080C14] bg-brand-ambient text-neutral-900 dark:text-neutral-100 flex flex-col">
      {/* Compact Header */}
      <header className="px-5 sm:px-8 h-16 flex items-center justify-between max-w-7xl w-full mx-auto">
        <BrandLogo size="md" subtitle="Ritme Jadwal & Fokus" />

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={onToggleTheme}
          aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className="min-w-[40px] min-h-[40px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/80 dark:bg-[#111827]/80 backdrop-blur-sm text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </motion.button>
      </header>

      {/* Main Split Showcase + Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          {/* Left Editorial Oceanic Gradient Showcase */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Ringkasan fitur aplikasi"
            className="hidden lg:flex lg:col-span-6 rounded-3xl p-10 flex-col justify-between relative overflow-hidden text-white border border-white/10"
            style={{
              backgroundImage:
                'radial-gradient(circle at 85% 15%, rgba(6, 182, 212, 0.34), transparent 48%), radial-gradient(circle at 15% 85%, rgba(37, 99, 235, 0.36), transparent 52%), linear-gradient(155deg, #061424 0%, #0C2342 52%, #0A111D 100%)',
            }}
          >
            <div className="relative z-10">
              <p className="text-xs font-semibold tracking-wider text-sky-300">
                KalaFlow · Produktivitas Personal Cerdas
              </p>
              <h1 className="mt-3 text-4xl font-extrabold tracking-tight leading-[1.15] text-balance">
                Kendalikan waktu, jadwal berjam, dan ritme fokus Anda.
              </h1>
              <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
                Atur tugas berwaktu dengan pengingat tepat waktu, tugas berulang otomatis, kebiasaan berjadwal, serta ruang fokus beraudio ambient dalam satu pengalaman yang cepat dan jernih.
              </p>
            </div>

            <div className="relative z-10 space-y-4 pt-8 border-t border-white/10">
              <div className="flex items-start gap-3.5">
                <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 text-sky-300">
                  <BellRing className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Notifikasi Jadwal Tepat Waktu &amp; Tunda
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Atur jam spesifik hingga menitnya, pilih pengingat lebih awal, dan tunda langsung dari notifikasi.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 text-teal-300">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Tugas Berulang &amp; Timeline Harian
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Jadwal harian, hari kerja, mingguan, hingga bulanan berlanjut otomatis begitu diselesaikan.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 text-indigo-300">
                  <Timer className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Mode Fokus Kustom &amp; Soundscape Ambient
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Timer fleksibel dengan siklus istirahat otomatis dan audio latar hujan atau deep ambient.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 text-cyan-300">
                  <Flame className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Pelacak Kebiasaan &amp; Analitik Keseimbangan
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Pantau streak konsistensi, radar area aktivitas, dan target mingguan Anda.
                  </p>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Right Interactive Login / Register Form */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex items-center justify-center"
          >
            <div className="w-full max-w-md rounded-3xl border border-neutral-200/90 dark:border-neutral-800 bg-white/95 dark:bg-[#111622]/95 backdrop-blur-md p-6 sm:p-8 shadow-sm">
              <div className="mb-6">
                <h2 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
                  {mode === 'login' ? 'Selamat Datang Kembali' : 'Buat Akun Baru'}
                </h2>
                <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                  {mode === 'login'
                    ? 'Masuk untuk mengakses daftar tugas, kebiasaan, dan pengaturan Anda.'
                    : 'Daftar gratis untuk menyimpan seluruh progres dan preferensi pribadi.'}
                </p>
              </div>

              {/* Segmented Mode Switcher with smooth spring pill */}
              <div
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800 mb-6"
                role="tablist"
                aria-label="Pilih mode autentikasi"
              >
                {(['login', 'register'] as const).map((tab) => {
                  const selected = mode === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => switchMode(tab)}
                      className={`relative min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'text-neutral-900 dark:text-neutral-50'
                          : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="authTabIndicator"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-white dark:bg-[#1A2133] shadow-xs"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">
                        {tab === 'login' ? 'Masuk' : 'Daftar Akun'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <AnimatePresence initial={false} mode="popLayout">
                  {mode === 'register' && (
                    <motion.div
                      key="register-name-role"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-4"
                    >
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                        >
                          Nama Lengkap
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Contoh: Nadia Kusuma"
                            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="auth-role"
                          className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                        >
                          Peran Aktivitas Utama
                        </label>
                        <select
                          id="auth-role"
                          value={role}
                          onChange={(e) => setRole(e.target.value as UserRoleId)}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer"
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    Alamat Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'register' ? 'Minimal 8 karakter' : 'Masukkan kata sandi'
                      }
                      className="w-full min-h-[44px] pl-10 pr-11 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="min-w-[40px] min-h-[40px] absolute right-1 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 flex items-center justify-center cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Konfirmasi Kata Sandi
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi kata sandi"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />

                    <label className="mt-3 flex items-center gap-2.5 text-xs text-neutral-600 dark:text-neutral-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeStarterData}
                        onChange={(e) => setIncludeStarterData(e.target.checked)}
                        style={{ accentColor: 'var(--grad-via)' }}
                        className="w-4 h-4 rounded"
                      />
                      <span>Sertakan contoh tugas & kebiasaan awal agar langsung siap pakai</span>
                    </label>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300"
                  >
                    {error}
                  </div>
                )}

                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.985 }}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-brand-gradient bg-brand-gradient-hover disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                >
                  <span>
                    {submitting
                      ? 'Memproses...'
                      : mode === 'login'
                        ? 'Masuk ke Workspace'
                        : 'Daftar & Mulai Sekarang'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </form>

              <div className="mt-5 pt-5 border-t border-neutral-200 dark:border-neutral-800">
                <motion.button
                  type="button"
                  disabled={submitting}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={handleDemoLogin}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800/70 text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                >
                  Coba Cepat dengan Akun Demo Tamu
                </motion.button>
              </div>
            </div>
          </motion.section>
        </div>
      </main>
    </div>
  );
};
