/** 화면 모드: 밝게(기본) · 어둡게 · 기기 설정 따라가기. html[data-theme] 하나로 색 토큰을 바꾼다 (@lite/ui theme.css) */
export type ThemeMode = 'light' | 'dark' | 'system';
export const THEME_KEY = 'lite-theme';
const BAR = { light: '#ffffff', dark: '#0a0d12' };

/** 화면이 그려지기 전에 넣는다 (밝은 화면이 번쩍이지 않게) */
export const THEME_BOOT = `(function(){try{var m=localStorage.getItem('${THEME_KEY}')||'light';var d=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.dataset.theme='dark'}catch(e){}})()`;

export function readTheme(): ThemeMode {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'dark' || v === 'system' ? v : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(mode: ThemeMode = readTheme()) {
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) document.documentElement.dataset.theme = 'dark';
  else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? BAR.dark : BAR.light);
}

export function saveTheme(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    /* 저장이 막힌 브라우저에서는 이번 화면에만 적용한다 */
  }
  applyTheme(mode);
}
