/**
 * String table loader (English only in v1; keys in place for future localization).
 */
import enStrings from '../../data/i18n/en.json';

export type I18nKey = keyof typeof enStrings;

const strings: Record<string, string> = { ...enStrings };

export function t(key: I18nKey): string {
  return strings[key] ?? key;
}
