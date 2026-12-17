import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Category, CategoryIconKey } from '../types/productivity';
import {
  canAddCustomCategory,
  clampWeeklyTarget,
  MAX_ACTIVE_CATEGORIES,
  resolveDefaultCategoryIcon,
  validateCategoryName,
} from '../utils/productivity';
import { AREA_ICON_OPTIONS, AreaIcon } from './AreaIcon';

interface CategoryManagerModalProps {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onAddCategory: (payload: {
    name: string;
    accentHex: string;
    iconKey: CategoryIconKey;
    weeklyTarget: number;
    description: string;
  }) => void;
  onUpdateCategory: (
    categoryId: string,
    updates: {
      name: string;
      accentHex: string;
      iconKey: CategoryIconKey;
      weeklyTarget: number;
      description: string;
    }
  ) => void;
  onReorderCategory: (categoryId: string, direction: 'up' | 'down') => void;
  onToggleVisibility: (categoryId: string) => void;
  onDeleteCustomCategory: (categoryId: string) => void;
}

const ACCENT_PALETTE = [
  { label: 'Biru Samudra', hex: '#0284C7' },
  { label: 'Biru Akademik', hex: '#2563EB' },
  { label: 'Teal Segar', hex: '#0D9488' },
  { label: 'Hijau Zamrud', hex: '#059669' },
  { label: 'Ungu Indigo', hex: '#6366F1' },
  { label: 'Kuning Amber', hex: '#D97706' },
];

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  open,
  categories,
  onClose,
  onAddCategory,
  onUpdateCategory,
  onReorderCategory,
  onToggleVisibility,
  onDeleteCustomCategory,
}) => {
  const [name, setName] = useState('');
  const [accentHex, setAccentHex] = useState('#059669');
  const [iconKey, setIconKey] = useState<CategoryIconKey>('sparkles');
  const [weeklyTarget, setWeeklyTarget] = useState('5');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editHex, setEditHex] = useState('#0284C7');
  const [editIconKey, setEditIconKey] = useState<CategoryIconKey>('user');
  const [editTarget, setEditTarget] = useState('5');
  const [editDesc, setEditDesc] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setEditError(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const activeCount = categories.filter((c) => c.isVisible).length;
  const capacityCheck = canAddCustomCategory(categories);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!capacityCheck.ok) {
      setError(capacityCheck.reason ?? 'Batas area aktivitas tercapai.');
      return;
    }
    const nameError = validateCategoryName(name, categories);
    if (nameError) {
      setError(nameError);
      return;
    }
    onAddCategory({
      name: name.trim(),
      accentHex,
      iconKey,
      weeklyTarget: clampWeeklyTarget(Number(weeklyTarget)),
      description: description.trim().slice(0, 80),
    });
    setName('');
    setDescription('');
    setWeeklyTarget('5');
    setError(null);
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditHex(cat.accentHex);
    setEditIconKey(resolveDefaultCategoryIcon(cat));
    setEditTarget(String(clampWeeklyTarget(cat.weeklyTarget ?? 5)));
    setEditDesc(cat.description ?? '');
    setEditError(null);
  };

  const saveEdit = (catId: string) => {
    const err = validateCategoryName(editName, categories, catId);
    if (err) {
      setEditError(err);
      return;
    }
    onUpdateCategory(catId, {
      name: editName.trim(),
      accentHex: editHex,
      iconKey: editIconKey,
      weeklyTarget: clampWeeklyTarget(Number(editTarget)),
      description: editDesc.trim().slice(0, 80),
    });
    setEditingId(null);
    setEditError(null);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="relative z-10 w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101522] p-5 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
              <div>
                <h2
                  id="category-modal-title"
                  className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
                >
                  Sesuaikan Area Aktivitas
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono-num">
                  {activeCount} / {MAX_ACTIVE_CATEGORIES} area aktif · atur ikon, warna, urutan & target mingguan
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup penyesuaian area aktivitas"
                className="min-w-[40px] min-h-[40px] rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 space-y-2 flex-1 overflow-y-auto pr-1 divide-y divide-neutral-100 dark:divide-neutral-800/70">
              {categories.map((cat, idx) => {
                const isEditing = editingId === cat.id;
                const icon = resolveDefaultCategoryIcon(cat);
                const target = clampWeeklyTarget(cat.weeklyTarget ?? 5);

                return (
                  <div key={cat.id} className="py-2.5">
                    {isEditing ? (
                      <div className="space-y-3 bg-neutral-50 dark:bg-neutral-900/70 p-3 rounded-xl border border-neutral-200/80 dark:border-neutral-800">
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => {
                              setEditName(e.target.value);
                              if (editError) setEditError(null);
                            }}
                            aria-label={`Edit nama area ${cat.name}`}
                            className="flex-1 min-w-[140px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                          />
                          <div className="flex items-center gap-1.5">
                            <label
                              htmlFor={`edit-target-${cat.id}`}
                              className="text-[11px] text-neutral-500 dark:text-neutral-400 whitespace-nowrap"
                            >
                              Target/mgg:
                            </label>
                            <input
                              id={`edit-target-${cat.id}`}
                              type="number"
                              min={1}
                              max={30}
                              value={editTarget}
                              onChange={(e) => setEditTarget(e.target.value)}
                              aria-label={`Target mingguan ${cat.name}`}
                              className="w-16 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 py-1.5 text-xs font-mono-num text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => saveEdit(cat.id)}
                            aria-label="Simpan area aktivitas"
                            className="min-w-[36px] min-h-[36px] rounded-lg bg-brand-gradient text-white flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Batal edit area"
                            className="min-w-[36px] min-h-[36px] rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-500 flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <input
                          type="text"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          placeholder="Fokus singkat area ini (opsional)..."
                          aria-label={`Deskripsi area ${cat.name}`}
                          className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              Ikon:
                            </span>
                            {AREA_ICON_OPTIONS.map((opt) => {
                              const activeIcon = editIconKey === opt.key;
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => setEditIconKey(opt.key)}
                                  aria-label={`Pilih ikon ${opt.label}`}
                                  aria-pressed={activeIcon}
                                  className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                                    activeIcon
                                      ? 'border-blue-500 bg-brand-soft text-brand-accent'
                                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                                  }`}
                                >
                                  <AreaIcon iconKey={opt.key} className="w-3.5 h-3.5" />
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              Warna:
                            </span>
                            {ACCENT_PALETTE.map((swatch) => (
                              <button
                                key={swatch.hex}
                                type="button"
                                onClick={() => setEditHex(swatch.hex)}
                                aria-label={`Pilih ${swatch.label}`}
                                className={`w-5 h-5 rounded-md transition-transform cursor-pointer ${
                                  editHex === swatch.hex
                                    ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-[#101522] scale-110'
                                    : 'opacity-75 hover:opacity-100'
                                }`}
                                style={{ backgroundColor: swatch.hex }}
                              />
                            ))}
                          </div>
                        </div>

                        {editError && (
                          <p role="alert" className="text-xs text-amber-600 dark:text-amber-400">
                            {editError}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: `${cat.accentHex}18`,
                              color: cat.accentHex,
                            }}
                            aria-hidden="true"
                          >
                            <AreaIcon iconKey={icon} categoryId={cat.id} className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-sm font-medium truncate ${
                                  cat.isVisible
                                    ? 'text-neutral-900 dark:text-neutral-100'
                                    : 'text-neutral-400 line-through'
                                }`}
                              >
                                {cat.name}
                              </span>
                              <span className="text-[11px] font-mono-num text-neutral-400 dark:text-neutral-500">
                                {cat.isBuiltIn ? 'Bawaan' : 'Custom'} · Target {target}/mgg
                              </span>
                            </div>
                            {cat.description && (
                              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                                {cat.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onReorderCategory(cat.id, 'up')}
                            aria-label={`Naikkan urutan ${cat.name}`}
                            className="min-w-[32px] min-h-[32px] rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === categories.length - 1}
                            onClick={() => onReorderCategory(cat.id, 'down')}
                            aria-label={`Turunkan urutan ${cat.name}`}
                            className="min-w-[32px] min-h-[32px] rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(cat)}
                            aria-label={`Edit area ${cat.name}`}
                            className="min-w-[34px] min-h-[34px] rounded-lg text-neutral-500 hover:text-brand-accent hover:bg-brand-soft flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleVisibility(cat.id)}
                            aria-label={
                              cat.isVisible
                                ? `Sembunyikan area ${cat.name}`
                                : `Tampilkan area ${cat.name}`
                            }
                            className="min-w-[34px] min-h-[34px] rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
                          >
                            {cat.isVisible ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </button>
                          {!cat.isBuiltIn && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomCategory(cat.id)}
                              aria-label={`Hapus area ${cat.name}`}
                              className="min-w-[34px] min-h-[34px] rounded-lg text-neutral-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleSubmit}
              className="mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3 shrink-0"
            >
              <div>
                <label
                  htmlFor="custom-category-name"
                  className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1.5"
                >
                  Tambah Area Aktivitas Custom
                </label>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    id="custom-category-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Misal: Kesehatan atau Keuangan"
                    disabled={!capacityCheck.ok}
                    className="flex-1 min-w-[160px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35 disabled:opacity-50"
                  />
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="custom-category-target"
                      className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap"
                    >
                      Target/mgg:
                    </label>
                    <input
                      id="custom-category-target"
                      type="number"
                      min={1}
                      max={30}
                      value={weeklyTarget}
                      onChange={(e) => setWeeklyTarget(e.target.value)}
                      disabled={!capacityCheck.ok}
                      className="w-16 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-2.5 py-2 text-xs font-mono-num text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!capacityCheck.ok}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-brand-gradient bg-brand-gradient-hover disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah</span>
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tujuan atau fokus area baru (opsional)..."
                aria-label="Tujuan area baru"
                disabled={!capacityCheck.ok}
                className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Pilih ikon area">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">Ikon:</span>
                  {AREA_ICON_OPTIONS.map((opt) => {
                    const active = iconKey === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setIconKey(opt.key)}
                        aria-label={`Ikon ${opt.label}`}
                        aria-pressed={active}
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-500 bg-brand-soft text-brand-accent'
                            : 'border-neutral-200 dark:border-neutral-700 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                        }`}
                      >
                        <AreaIcon iconKey={opt.key} className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2" role="group" aria-label="Pilih warna area">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">Warna:</span>
                  {ACCENT_PALETTE.map((swatch) => (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() => setAccentHex(swatch.hex)}
                      aria-label={swatch.label}
                      aria-pressed={accentHex === swatch.hex}
                      className={`w-6 h-6 rounded-md transition-transform cursor-pointer ${
                        accentHex === swatch.hex
                          ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-[#101522] scale-110'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs text-amber-600 dark:text-amber-400">
                  {error}
                </p>
              )}
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
