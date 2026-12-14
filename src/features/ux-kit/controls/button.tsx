import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import type { VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { buttonVariants } from './button-variants';
import { buttonSizeFor, useControlPlace } from './control-place';
import { useDisabledTitle } from './use-disabled-title';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

/**
 * The Forge button (P01 D3): a drop-in for `@/components/ui/button`; sizes and variants are in `button-variants.ts`,
 * and without a size it takes the size of its place (`ControlPlaceProvider`, owner 14 Dec 2026). A disabled button
 * shows its `aria-describedby` reason on hover (owner 13 Dec 2026).
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  const place = useControlPlace();
  const setRef = useDisabledTitle(ref, props.disabled, props['aria-describedby'], props.title);
  return <Comp className={cn(buttonVariants({ variant, size: buttonSizeFor(size, place), className }))} ref={setRef} {...props} />;
});
Button.displayName = 'Button';

export { Button };
