import * as React from 'react';
import { cn } from '@/lib/utils';
import { useControlPlace, type ControlPlace } from './control-place';

/** Height and text by place (owner 14 Dec 2026); below 768 px 40 px and 16 px text, so iOS does not zoom on focus. */
const INPUT_SIZE: Record<ControlPlace, string> = {
  header: 'h-8 md:text-[13px]',
  card: 'h-7 md:text-xs',
  row: 'h-6 md:text-xs',
};

/**
 * The Forge text input (P01 D3): 32 px, 13 px text from 768 px up; 40 px and 16 px text below it (16 px stops
 * iOS zooming the page on focus). In a card head 28 px / 12 px, in a table row 24 px / 12 px (its place, owner
 * 14 Dec 2026). Drop-in for the generated `@/components/ui/input`.
 */
const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(({ className, type, ...props }, ref) => {
  const place = useControlPlace();
  return (
    <input
      type={type}
      className={cn(
        'flex w-full rounded-md border border-input bg-background px-2.5 py-1 text-base ring-offset-background max-md:h-10',
        INPUT_SIZE[place ?? 'header'],
        'file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export { Input };
