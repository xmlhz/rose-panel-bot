import React, { createContext, useContext, useLayoutEffect, useMemo } from 'react';
import { DEFAULT_LANGUAGE, normalizeLanguage, resolveEffectiveLanguage } from './language.js';

export const LANGUAGE_STORAGE_KEY = 'rose_panel_lang';

let currentLangCache = '';

export function getCurrentLang() {
  return currentLangCache || 'zh';
}

export function setCurrentLang(lang) {
  currentLangCache = lang === 'en' ? 'en' : 'zh';
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLangCache === 'en' ? 'en' : 'zh-CN';
    document.documentElement.setAttribute('data-lang', currentLangCache);
  }
}

export function readLocalLanguageOverride() {
  try {
    const saved = String(localStorage.getItem(LANGUAGE_STORAGE_KEY) || '').trim().toLowerCase();
    return saved === 'zh' || saved === 'en' ? saved : '';
  } catch {
    return '';
  }
}

export function writeLocalLanguageOverride(lang) {
  try {
    if (lang === 'zh' || lang === 'en') {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } else {
      localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function readBrowserLanguages() {
  if (typeof navigator === 'undefined') return [];
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return navigator.languages;
  }
  return navigator.language ? [navigator.language] : [];
}

export function readTelegramLanguageCode() {
  if (typeof window === 'undefined') return '';
  return String(window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code || '').trim();
}

export function resolveInitialLang(configLanguage = DEFAULT_LANGUAGE) {
  return resolveEffectiveLanguage({
    configLanguage: normalizeLanguage(configLanguage),
    localOverride: readLocalLanguageOverride(),
    tgLanguageCode: readTelegramLanguageCode(),
    browserLanguages: readBrowserLanguages(),
  });
}

const defaultCtx = {
  lang: 'zh',
  isEn: false,
  configLanguage: DEFAULT_LANGUAGE,
  localOverride: '',
  L: (zh, en) => zh,
  toggleLanguage: () => {},
  setLocalLanguage: () => {},
  resetLocalLanguage: () => {},
};

const I18nContext = createContext(defaultCtx);

export function I18nProvider({
  lang = 'zh',
  configLanguage = DEFAULT_LANGUAGE,
  localOverride = '',
  toggleLanguage,
  setLocalLanguage,
  resetLocalLanguage,
  children,
}) {
  const safeLang = lang === 'en' ? 'en' : 'zh';

  useLayoutEffect(() => {
    setCurrentLang(safeLang);
  }, [safeLang]);

  const value = useMemo(
    () => ({
      lang: safeLang,
      isEn: safeLang === 'en',
      configLanguage: normalizeLanguage(configLanguage),
      localOverride,
      L: (zh, en) => (safeLang === 'en' ? en : zh),
      toggleLanguage: toggleLanguage || (() => {}),
      setLocalLanguage: setLocalLanguage || (() => {}),
      resetLocalLanguage: resetLocalLanguage || (() => {}),
    }),
    [safeLang, configLanguage, localOverride, toggleLanguage, setLocalLanguage, resetLocalLanguage]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
