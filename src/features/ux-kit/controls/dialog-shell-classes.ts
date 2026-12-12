/**
 * The one dialog look (P01 D6), shared by `DialogShell` (Radix Dialog) and `ConfirmDialog` (Radix AlertDialog):
 * three widths, a primary-colour head with the title and the object, a body that scrolls inside and a foot with the
 * buttons on the right. The whole dialog is at most 100vh − 64 px tall and 100vw − 16 px wide.
 */
export const DIALOG_WIDTH_CLASS = {
  sm: 'max-w-[480px]',
  md: 'max-w-[720px]',
  lg: 'max-w-[880px]',
} as const;

export type DialogShellSize = keyof typeof DIALOG_WIDTH_CLASS;

/** The frame over a shadcn content's own classes (grid, gap-4, p-6, max-w-lg are replaced through tailwind-merge). */
export const DIALOG_FRAME_CLASS =
  'flex max-h-[calc(100vh-64px)] w-[calc(100vw-16px)] flex-col gap-0 overflow-hidden rounded-lg border bg-background p-0 shadow-lg';

export const DIALOG_HEAD_CLASS = 'flex shrink-0 items-start justify-between gap-3 bg-primary py-3 pl-5 pr-3 text-primary-foreground';

export const DIALOG_TITLE_CLASS = 'text-base font-semibold leading-6 tracking-normal text-primary-foreground';

export const DIALOG_SUBTITLE_CLASS = 'truncate text-[13px] leading-5 text-primary-foreground/90';

export const DIALOG_BODY_CLASS = 'min-h-0 flex-1 overflow-y-auto px-5 py-4';

export const DIALOG_FOOT_CLASS = 'flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-5 pb-4 pt-3 [&>button]:whitespace-nowrap';

/** The close button on the band: the ghost icon button, in the head's text colour. */
export const DIALOG_CLOSE_CLASS = 'shrink-0 text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground';
