import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/core/i18n/types';

/**
 * Lightweight preferences live in LocalStorage (docs/ARCHITECTURE.md §5).
 * Records (profiles, history, scores) live in IndexedDB.
 */
interface SettingsState {
  locale: Locale;
  sound: boolean;
  /** Menu background music. */
  music: boolean;
  haptics: boolean;
  /** Result of the touch test in Settings; null until measured. */
  measuredTouchPoints: number | null;
  setLocale: (locale: Locale) => void;
  setSound: (on: boolean) => void;
  setMusic: (on: boolean) => void;
  setHaptics: (on: boolean) => void;
  setMeasuredTouchPoints: (n: number | null) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      locale: DEFAULT_LOCALE,
      sound: true,
      music: true,
      haptics: true,
      measuredTouchPoints: null,
      setLocale: (locale) => set({ locale: LOCALES.includes(locale) ? locale : DEFAULT_LOCALE }),
      setSound: (sound) => set({ sound }),
      setMusic: (music) => set({ music }),
      setHaptics: (haptics) => set({ haptics }),
      setMeasuredTouchPoints: (measuredTouchPoints) => set({ measuredTouchPoints }),
    }),
    {
      name: 'playverse.settings',
      version: 2,
      storage: createJSONStorage(() => localStorage),
      // v1 only had `locale`; new fields take their defaults.
      migrate: (persisted) => persisted as SettingsState,
    },
  ),
);

// Keep <html lang> in sync for screen readers and correct Thai line breaking.
if (typeof document !== 'undefined') {
  const apply = (l: Locale) => document.documentElement.setAttribute('lang', l);
  apply(useSettings.getState().locale);
  useSettings.subscribe((s) => apply(s.locale));
}
