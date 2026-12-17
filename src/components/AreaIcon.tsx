import React from 'react';
import {
  BookOpen,
  Briefcase,
  Compass,
  GraduationCap,
  HeartPulse,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react';
import { CategoryIconKey } from '../types/productivity';

export const AREA_ICON_OPTIONS: {
  key: CategoryIconKey;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}[] = [
  { key: 'user', label: 'Personal', icon: User },
  { key: 'graduation', label: 'Akademik', icon: GraduationCap },
  { key: 'briefcase', label: 'Pekerjaan', icon: Briefcase },
  { key: 'heart', label: 'Kesehatan', icon: HeartPulse },
  { key: 'wallet', label: 'Keuangan', icon: Wallet },
  { key: 'book', label: 'Belajar', icon: BookOpen },
  { key: 'compass', label: 'Eksplorasi', icon: Compass },
  { key: 'sparkles', label: 'Kreativitas', icon: Sparkles },
];

export function resolveCategoryIconKey(
  iconKey: CategoryIconKey | undefined,
  categoryId?: string
): CategoryIconKey {
  if (iconKey && AREA_ICON_OPTIONS.some((o) => o.key === iconKey)) {
    return iconKey;
  }
  if (categoryId === 'personal') return 'user';
  if (categoryId === 'akademik') return 'graduation';
  if (categoryId === 'pekerjaan') return 'briefcase';
  return 'sparkles';
}

interface AreaIconProps {
  iconKey?: CategoryIconKey;
  categoryId?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const AreaIcon: React.FC<AreaIconProps> = ({
  iconKey,
  categoryId,
  className = 'w-4 h-4',
  style,
}) => {
  const resolved = resolveCategoryIconKey(iconKey, categoryId);
  const found = AREA_ICON_OPTIONS.find((item) => item.key === resolved) ?? AREA_ICON_OPTIONS[0];
  const IconComp = found.icon;
  return <IconComp className={className} style={style} aria-hidden="true" />;
};
