import { useEffect, type ReactNode } from 'react';
import { ThemeProvider, useTheme } from 'next-themes';
import { DEFAULT_THEME, THEME_STORAGE_KEY } from './theme-storage';

/**
 * The browser's theme colour (mobile address bar, installed app) follows the page surface token of the theme in
 * force. The token's text is handed over as is, never parsed (skill §13 rule 20).
 */
function useThemeColorMeta(): void {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    const colour = getComputedStyle(document.documentElement).getPropertyValue('--traverse-surface-page').trim();
    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = colour;
  }, [resolvedTheme]);
}

function ThemeColorMeta() {
  useThemeColorMeta();
  return null;
}

/**
 * App-wide Traverse Day / Night (skill §1): `data-theme` on <html> switches the token set in
 * src/styles/traverse. Day is the default, the OS preference is not followed, no value map (it would drop the
 * attribute on first paint). `public/theme-init.js` sets the stored theme before the first frame.
 */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="data-theme"
      themes={['day', 'night']}
      defaultTheme={DEFAULT_THEME}
      enableSystem={false}
      storageKey={THEME_STORAGE_KEY}
      disableTransitionOnChange
    >
      <ThemeColorMeta />
      {children}
    </ThemeProvider>
  );
}
