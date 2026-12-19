import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import strings from '@shared/ui-strings.json';
import type { Lang } from './types';

const stored = (typeof localStorage !== 'undefined' && (localStorage.getItem('zk_lang') as Lang | null)) || null;
const fromUrl = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('lang') as Lang | null) : null;
const initial: Lang = fromUrl === 'en' || fromUrl === 'so' ? fromUrl : stored ?? 'so';

void i18n.use(initReactI18next).init({
  resources: { so: { translation: strings.so }, en: { translation: strings.en } },
  lng: initial,
  fallbackLng: 'so',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export function applyOverrides(overrides: Record<Lang, Record<string, string>> | undefined) {
  if (!overrides) return;
  for (const lng of ['so', 'en'] as const) {
    const base = (strings as any)[lng] as Record<string, string>;
    i18n.addResourceBundle(lng, 'translation', { ...base, ...(overrides[lng] ?? {}) }, true, true);
  }
}

export function setLanguage(lng: Lang) {
  localStorage.setItem('zk_lang', lng);
  document.documentElement.lang = lng;
  void i18n.changeLanguage(lng);
}

export default i18n;
