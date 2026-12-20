import i18n, { type TFunction } from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { LanguageCode, ReadinessReasonCode } from '@thiran/contracts';
import en from './en.json';
import ta from './ta.json';
import { REGIONAL_UI_RESOURCES } from './regionalLanguages';

const PREF_STORAGE_KEY = 'thiran.preferences.v1';
const VALID_LANGS: LanguageCode[] = ['en', 'ta', 'hi', 'te', 'kn', 'ml', 'bn'];

function detectInitialLanguage(): LanguageCode {
  try {
    const raw = window.localStorage.getItem(PREF_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { language?: string };
      if (parsed.language && VALID_LANGS.includes(parsed.language as LanguageCode)) {
        return parsed.language as LanguageCode;
      }
    }
  } catch {
    // Ignore storage read failures in restricted environments
  }
  return 'en';
}

const initialLanguage = typeof window !== 'undefined' ? detectInitialLanguage() : 'en';

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      ta: { translation: ta },
      hi: { translation: REGIONAL_UI_RESOURCES.hi },
      te: { translation: REGIONAL_UI_RESOURCES.te },
      kn: { translation: REGIONAL_UI_RESOURCES.kn },
      ml: { translation: REGIONAL_UI_RESOURCES.ml },
      bn: { translation: REGIONAL_UI_RESOURCES.bn },
    },
    lng: initialLanguage,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });
}

if (typeof document !== 'undefined') {
  document.documentElement.lang = i18n.language || initialLanguage;
}

export function setDocumentLanguage(lang: LanguageCode): void {
  void i18n.changeLanguage(lang);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
}

export function translateReasonCode(t: TFunction, code: ReadinessReasonCode): string {
  const key = `reasons.${code}`;
  if (i18n.exists(key)) {
    return t(key);
  }
  return t('reasons.UNKNOWN_FALLBACK', { code });
}

export default i18n;
