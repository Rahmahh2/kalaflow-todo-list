import { GradientThemeId } from '../types/productivity';

export interface GradientThemeMeta {
  id: GradientThemeId;
  name: string;
  description: string;
  from: string;
  via: string;
  to: string;
  softBgLight: string;
  softBgDark: string;
  textLight: string;
  textDark: string;
}

export const GRADIENT_THEMES: Record<GradientThemeId, GradientThemeMeta> = {
  ocean: {
    id: 'ocean',
    name: 'Oceanic Indigo',
    description: 'Gradasi biru samudra ke cyan cerah yang tenang, jernih, dan modern.',
    from: '#0284C7',
    via: '#2563EB',
    to: '#06B6D4',
    softBgLight: 'rgba(37, 99, 235, 0.09)',
    softBgDark: 'rgba(56, 189, 248, 0.15)',
    textLight: '#1D4ED8',
    textDark: '#38BDF8',
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Aurora',
    description: 'Perpaduan teal ke hijau zamrud yang segar, seimbang, dan menenangkan.',
    from: '#0D9488',
    via: '#059669',
    to: '#10B981',
    softBgLight: 'rgba(5, 150, 105, 0.09)',
    softBgDark: 'rgba(52, 211, 153, 0.15)',
    textLight: '#047857',
    textDark: '#34D399',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt Violet',
    description: 'Gradasi biru kobalt ke indigo elektrik yang tajam dan futuristik.',
    from: '#2563EB',
    via: '#4F46E5',
    to: '#7C3AED',
    softBgLight: 'rgba(79, 70, 229, 0.09)',
    softBgDark: 'rgba(129, 140, 248, 0.16)',
    textLight: '#4338CA',
    textDark: '#818CF8',
  },
};

export function resolveGradientThemeId(id: string | undefined): GradientThemeId {
  if (id === 'ocean' || id === 'emerald' || id === 'cobalt') {
    return id;
  }
  return 'ocean';
}

export function applyGradientThemeToRoot(themeId: GradientThemeId | string): void {
  const safeId = resolveGradientThemeId(themeId);
  const theme = GRADIENT_THEMES[safeId];
  const root = document.documentElement;
  root.style.setProperty('--grad-from', theme.from);
  root.style.setProperty('--grad-via', theme.via);
  root.style.setProperty('--grad-to', theme.to);
  root.style.setProperty('--grad-soft-light', theme.softBgLight);
  root.style.setProperty('--grad-soft-dark', theme.softBgDark);
  root.style.setProperty('--grad-text-light', theme.textLight);
  root.style.setProperty('--grad-text-dark', theme.textDark);
}
