/** The two Traverse themes (skill §1); Day is the default. Applied as <html data-theme>. */
export type AppTheme = 'day' | 'night';

export const DEFAULT_THEME: AppTheme = 'day';

/**
 * localStorage key of the user's theme choice (namespaced like the other `proact.*` preferences). The pre-paint
 * script `public/theme-init.js` reads it before React and rewrites the old "light" / "dark" values once.
 */
export const THEME_STORAGE_KEY = 'proact.theme';
