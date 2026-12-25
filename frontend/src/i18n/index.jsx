import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import en from './en';
import hi from './hi';
import mr from './mr';
import { getErrorMessage } from '../services/api';
import { SERVER_MESSAGES } from './serverMessages';
import { LANGUAGES } from './languages';

// Usage in a component:
//   const { t, tn, tv, ago, errorText } = useLang();
//   t('home.title')                      -> text in the chosen language
//   t('post.subNew', { shop: 'Sharma' })  -> fills {shop}
//   tn('job.openings', 3)                 -> "3 openings" (uses _one / _many keys)
//   tv('cat', job.category)               -> translated label for a stored value
//   ago(job.created_at)                   -> "2 hours ago"
//   errorText(err)                        -> server / network error in the chosen language

const DICTIONARIES = { EN: en, HI: hi, MR: mr };
const STORAGE_KEY = 'localjob_lang';

// Saved choice, else the phone/browser language, else English
const initialLang = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (DICTIONARIES[saved]) return saved;
  } catch {
    // Storage blocked: fall through
  }
  const browser = (navigator.language || '').toLowerCase();
  if (browser.startsWith('mr')) return 'MR';
  if (browser.startsWith('hi')) return 'HI';
  return 'EN';
};

const fill = (text, params) =>
  params ? text.replace(/\{(\w+)\}/g, (match, name) => (params[name] ?? match)) : text;

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(initialLang);

  const setLang = (code) => {
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Storage blocked: choice lasts for this visit
    }
  };

  useEffect(() => {
    document.documentElement.lang = LANGUAGES.find((l) => l.code === lang).html;
  }, [lang]);

  const value = useMemo(() => {
    const dict = DICTIONARIES[lang];
    const locale = LANGUAGES.find((l) => l.code === lang).locale;

    const t = (key, params) => fill(dict[key] ?? en[key] ?? key, params);

    const tn = (key, n, params) => t(`${key}_${n === 1 ? 'one' : 'many'}`, { n, ...params });

    // Stored values (categories, work types...) stay in English in the database;
    // only the label is translated. Unknown values (typed by users) show as they are.
    const tv = (group, stored) => dict[`${group}.${stored}`] ?? en[`${group}.${stored}`] ?? stored;

    const ago = (isoDate) => {
      const seconds = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
      if (seconds < 60) return t('time.justNow');
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return t('time.minutes', { n: minutes });
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return tn('time.hours', hours);
      const days = Math.floor(hours / 24);
      if (days < 30) return tn('time.days', days);
      return new Date(isoDate).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const errorText = (err) => {
      const message = getErrorMessage(err);
      for (const [pattern, key] of SERVER_MESSAGES) {
        const match = message.match(pattern);
        if (match) return t(key, { n: match[1], role: match[1] && t(`role.${match[1]}`) });
      }
      return message;
    };

    return { lang, setLang, t, tn, tv, ago, errorText };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useLang = () => useContext(LanguageContext);
