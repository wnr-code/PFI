import React, { createContext, useCallback, useContext, useLayoutEffect, useState } from 'react';

export const THEME_KEY = 'pfi:theme';
export const RED_VISION_KEY = 'pfi:red-vision';
export const THEMES = ['monochrome', 'solar', 'atlas', 'amber', 'bento'];
const THEME_COLORS = { monochrome:'#0a0a0a', solar:'#f5f2eb', atlas:'#0f141c', amber:'#0b0804', bento:'#070b14' };
const ThemeContext = createContext({ theme:'monochrome', setTheme:()=>{}, redVision:false, setRedVision:()=>{} });
const readTheme = () => {
  try { const value = localStorage.getItem(THEME_KEY); return value === 'day' ? 'solar' : value === 'night' ? 'monochrome' : THEMES.includes(value) ? value : 'monochrome'; }
  catch { return 'monochrome'; }
};
const readRedVision = () => {
  try { return localStorage.getItem(RED_VISION_KEY) === 'on'; }
  catch { return false; }
};

// Preferences are local to this browser and do not require an account.
export function ThemeProvider({children}) {
  const [theme, setCurrentTheme] = useState(readTheme);
  const [redVision, setCurrentRedVision] = useState(readRedVision);
  const setTheme = useCallback(value => {
    if (!THEMES.includes(value)) return;
    setCurrentTheme(value);
    try { localStorage.setItem(THEME_KEY,value); } catch { /* storage may be blocked */ }
  }, []);
  const setRedVision = useCallback(value => {
    if (typeof value !== 'boolean') return;
    setCurrentRedVision(value);
    try { localStorage.setItem(RED_VISION_KEY,value ? 'on' : 'off'); } catch { /* storage may be blocked */ }
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.redVision = redVision ? 'on' : 'off';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content',redVision ? '#120000' : THEME_COLORS[theme]);
  }, [theme, redVision]);
  React.useEffect(() => {
    const onStorage = event => {
      if (event.key === THEME_KEY || event.key === null) setCurrentTheme(readTheme());
      if (event.key === RED_VISION_KEY || event.key === null) setCurrentRedVision(readRedVision());
    };
    window.addEventListener('storage',onStorage);
    return () => window.removeEventListener('storage',onStorage);
  }, []);
  return <ThemeContext.Provider value={{theme,setTheme,redVision,setRedVision}}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);
