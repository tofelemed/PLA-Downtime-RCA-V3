import { cva } from 'class-variance-authority';

/**
 * The Forge button (P01 D3): 32 px by default, 28 px `sm` for panel heads, toolbars and filter rows, and at
 * least 40 px below 768 px. Same variant and size names as the generated `@/components/ui/button`, so it is a
 * drop-in replacement; `outline` and `secondary` are the one grey secondary.
 */
export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent font-medium',
    'ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
    'disabled:cursor-not-allowed disabled:border-border-subtle disabled:bg-surface-raised disabled:text-text-muted',
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-action-hover',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border-border-subtle bg-surface-raised text-foreground hover:border-border-strong hover:bg-surface-hover',
        secondary: 'border-border-subtle bg-surface-raised text-foreground hover:border-border-strong hover:bg-surface-hover',
        ghost: 'bg-transparent text-muted-foreground hover:bg-surface-hover hover:text-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-8 px-3 text-[13px] max-md:h-10',
        sm: 'h-7 px-2.5 text-xs max-md:h-10 [&_svg]:size-3.5',
        lg: 'h-10 px-4 text-sm',
        icon: 'h-8 w-8 max-md:h-10 max-md:w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

/** A link styled as the grey secondary button (owner 13 Dec 2026: every secondary action is grey). */
export const SECONDARY_LINK_CLASS = buttonVariants({ variant: 'secondary' });
