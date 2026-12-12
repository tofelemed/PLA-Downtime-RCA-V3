import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * The Forge text input (P01 D3): 32 px, 13 px text from 768 px up; 40 px and 16 px text below it (16 px stops
 * iOS zooming the page on focus). Drop-in for the generated `@/components/ui/input`.
 */
const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    className={cn(
      'flex h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-base ring-offset-background max-md:h-10 md:text-[13px]',
      'file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = 'Input';

export { Input };
