// No map imports here, so tests can run without a browser
import INDONESIAN from './indonesian';

/** An English text of the app. A new one needs its Indonesian in indonesian.ts, or the type check fails. */
export type Text = keyof typeof INDONESIAN;
export type Language = 'en' | 'id';

const LANGUAGE_KEY = 'air-trail.language';

/** The stored choice, or else the browser's language: English for anything but Indonesian. */
export const readLanguage = (stored: string | null, browser = ''): Language => (stored === 'en' || stored === 'id' ? stored : browser.startsWith('id') ? 'id' : 'en');

function load() {
  try {
    return readLanguage(localStorage.getItem(LANGUAGE_KEY), navigator.language);
  } catch {
    // Storage can be refused, and tests have neither
    return readLanguage(null, globalThis.navigator?.language);
  }
}

/** Does not change while the page is open, so texts can also be translated when a module loads. */
export const language = load();

/** Remembers the language and loads the page again in it. */
export function setLanguage(next: Language) {
  try {
    localStorage.setItem(LANGUAGE_KEY, next);
  } catch {
    // Without storage the browser's language stays
  }
  window.location.reload();
}

/** A text in a language, with the values in place of {name}. */
export function translate(language: Language, text: Text, values: Record<string, string | number> = {}) {
  // Codes from upstream may have no translation
  const translated: string = (language === 'id' && INDONESIAN[text]) || text;

  return translated.replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
}

/** A text in the visitor's language: t('No limit'), or t('{count} now', { count: 2 }). */
export const t = (text: Text, values?: Record<string, string | number>) => translate(language, text, values);

const locale = language === 'id' ? 'id-ID' : 'en-GB';

export const formatNumber = (value: number, digits = 0) => value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** A time or date. Indonesian writes 15.46, but 15:46 is as common there and looks like our durations. */
export const formatTime = (time: number | Date, options: Intl.DateTimeFormatOptions) => new Date(time).toLocaleString(locale, options).replace(/(?<=\d)\.(?=\d)/g, ':');

export const CLOCK = { hour: '2-digit', minute: '2-digit' } as const;
