/* Apply local appearance before CSS paints. Keep this list in sync with src/theme.jsx. */
try {
  const value = localStorage.getItem('pfi:theme');
  document.documentElement.dataset.theme = value === 'day' ? 'solar' : value === 'night' ? 'monochrome' : ['monochrome','solar','atlas','amber','bento'].includes(value) ? value : 'monochrome';
  document.documentElement.dataset.redVision = localStorage.getItem('pfi:red-vision') === 'on' ? 'on' : 'off';
} catch {
  document.documentElement.dataset.theme = 'monochrome';
  document.documentElement.dataset.redVision = 'off';
}

// Set browser chrome early as well; this cannot control the device's brightness.
const themeColors = {monochrome:'#0a0a0a',solar:'#f5f2eb',atlas:'#0f141c',amber:'#0b0804',bento:'#070b14'};
const themeMeta = document.querySelector?.('meta[name="theme-color"]');
if (themeMeta) themeMeta.setAttribute('content', document.documentElement.dataset.redVision === 'on' ? '#120000' : themeColors[document.documentElement.dataset.theme]);
