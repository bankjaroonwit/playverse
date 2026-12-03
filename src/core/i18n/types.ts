import type { th } from './th';

export type Locale = 'th' | 'en';
export const LOCALES: readonly Locale[] = ['th', 'en'];
export const DEFAULT_LOCALE: Locale = 'th';

/** Widen literal strings so other locales can supply their own text with the same shape. */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => string
    ? (...args: A) => string
    : { [K in keyof T]: Widen<T[K]> };

export type Dictionary = Widen<typeof th>;

/** Localized text for game manifests and content: `{ th, en }`. */
export type LocalizedText = Record<Locale, string>;
