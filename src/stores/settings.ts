import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/core/i18n/types';

/**
 * Lightweight preferences live in LocalStorage (docs/ARCHITECTURE.md §5).
 * Records (profiles, history, scores) go to IndexedDB in Stage 2.
 */
interface SettingsState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      locale: DEFAULT_LOCALE,
      setLocale: (locale) => set({ locale: LOCALES.includes(locale) ? locale : DEFAULT_LOCALE }),
    }),
    {
      name: 'playverse.settings',
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

// Keep <html lang> in sync for screen readers and correct Thai line breaking.
if (typeof document !== 'undefined') {
  const apply = (l: Locale) => document.documentElement.setAttribute('lang', l);
  apply(useSettings.getState().locale);
  useSettings.subscribe((s) => apply(s.locale));
}
