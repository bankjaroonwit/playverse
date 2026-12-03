import type { Locale, LocalizedText } from '@/core/game/contract';

/** Pick the text for the current locale (falls back to Thai, the primary language). */
export function tr(locale: Locale, text: LocalizedText): string {
  return text[locale] ?? text.th;
}
