import React from 'react';
import { languagePath } from '../../../shared/english.mjs';

const spanish = text => text;
const english = (_text, translation) => translation;
const Language = React.createContext({ t: spanish, en: false, available: false });

export function LanguageProvider({ en = false, available, children }) {
  const value = React.useMemo(() => ({ en, available, t: en ? english : spanish }), [en, available]);
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = en ? 'en' : 'es-AR';
    return () => { root.lang = previous; };
  }, [en]);
  return React.createElement(Language.Provider, { value }, children);
}

export const useLanguage = () => React.useContext(Language);

export function LanguageLink({ path = '/', section, preview }) {
  const { en, available } = useLanguage();
  if (!available) return null;
  const anchor = section && section !== 'inicio' ? '#' + section : '';
  const label = en ? 'Cambiar a español' : 'Switch to English';
  return React.createElement('a', {
    className: 'language-link', lang: en ? 'es' : 'en', hrefLang: en ? 'es' : 'en',
    href: languagePath(path, !en, preview) + anchor, 'aria-label': label, title: label
  }, en ? 'ES' : 'EN');
}
