import { useSettings } from '@/stores/settings';
import { en } from './en';
import { th } from './th';
import type { Dictionary, Locale, LocalizedText } from './types';

export * from './types';

export const dictionaries: Record<Locale, Dictionary> = { th, en };

export function useI18n() {
  const locale = useSettings((s) => s.locale);
  return {
    locale,
    t: dictionaries[locale],
    /** Pick the right language from a `{ th, en }` object. */
    l: (text: LocalizedText) => text[locale],
  };
}
