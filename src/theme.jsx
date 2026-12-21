import React, { createContext, useCallback, useContext, useLayoutEffect, useState } from 'react';

export const THEME_KEY = 'pfi:theme';
const ThemeContext = createContext({ theme:'night', setTheme:()=>{} });
const readTheme = () => {
  try { return localStorage.getItem(THEME_KEY) === 'day' ? 'day' : 'night'; }
  catch { return 'night'; }
};

// Appearance is a device preference; no account or network request is required.
export function ThemeProvider({children}) {
  const [theme, setCurrentTheme] = useState(readTheme);
  const setTheme = useCallback(value => {
    if (value !== 'day' && value !== 'night') return;
    setCurrentTheme(value);
    try { localStorage.setItem(THEME_KEY,value); } catch { /* storage may be blocked */ }
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content',theme === 'day' ? '#e8edf0' : '#101d36');
  }, [theme]);
  React.useEffect(() => {
    const onStorage = event => {if(event.key === THEME_KEY || event.key === null) setCurrentTheme(readTheme());};
    window.addEventListener('storage',onStorage);
    return () => window.removeEventListener('storage',onStorage);
  }, []);
  return <ThemeContext.Provider value={{theme,setTheme}}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);
