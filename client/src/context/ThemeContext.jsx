import React from 'react';
import { h } from '../components/ui.js';

const storageKey = 'digitalcv_theme';
const ThemeContext = React.createContext(null);

export function ThemeProvider({ children }) {
  // La primera vista debe coincidir con el HTML. El inicio de index.html ya aplicó los colores.
  const [theme, setTheme] = React.useState('light');
  React.useLayoutEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  }, []);

  const value = React.useMemo(
    () => ({
      theme,
      toggleTheme: () => {
        const next = theme === 'dark' ? 'light' : 'dark';
        setTheme(next);
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem(storageKey, next); } catch { /* Almacenamiento deshabilitado. */ }
      }
    }),
    [theme]
  );

  return h(ThemeContext.Provider, { value }, children);
}

export function useTheme() {
  const context = React.useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme debe usarse dentro de ThemeProvider.');
  }

  return context;
}
