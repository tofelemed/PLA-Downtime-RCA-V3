import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from './button';
import { buttonVariants } from './button-variants';

/** P01 D3: 32 px controls, 28 px compact, 40 px below 768 px; primary fill and one grey secondary. */
describe('Forge Button', () => {
  it('is 32 px with 13 px text by default, 40 px below 768 px', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('h-8', 'px-3', 'text-[13px]', 'max-md:h-10', 'rounded-md', 'font-medium', 'gap-1.5');
  });

  it('has the compact, large and icon sizes', () => {
    expect(buttonVariants({ size: 'sm' }).split(' ')).toEqual(expect.arrayContaining(['h-7', 'px-2.5', 'text-xs', 'max-md:h-10', '[&_svg]:size-3.5']));
    expect(buttonVariants({ size: 'lg' }).split(' ')).toEqual(expect.arrayContaining(['h-10', 'px-4', 'text-sm']));
    expect(buttonVariants({ size: 'icon' }).split(' ')).toEqual(expect.arrayContaining(['h-8', 'w-8', 'max-md:h-10', 'max-md:w-10']));
  });

  it('fills the primary with the action colour', () => {
    expect(buttonVariants().split(' ')).toEqual(expect.arrayContaining(['bg-primary', 'text-primary-foreground', 'hover:bg-action-hover']));
  });

  it('draws outline and secondary as the same grey secondary', () => {
    const grey = ['bg-surface-raised', 'border-border-subtle', 'text-foreground', 'hover:bg-surface-hover', 'hover:border-border-strong'];
    expect(buttonVariants({ variant: 'outline' }).split(' ')).toEqual(expect.arrayContaining(grey));
    expect(buttonVariants({ variant: 'secondary' })).toBe(buttonVariants({ variant: 'outline' }));
  });

  it('keeps ghost, destructive and link apart', () => {
    expect(buttonVariants({ variant: 'ghost' }).split(' ')).toEqual(expect.arrayContaining(['bg-transparent', 'text-muted-foreground', 'hover:bg-surface-hover']));
    expect(buttonVariants({ variant: 'destructive' }).split(' ')).toEqual(expect.arrayContaining(['bg-destructive', 'text-destructive-foreground']));
    expect(buttonVariants({ variant: 'link' }).split(' ')).toEqual(expect.arrayContaining(['text-primary', 'hover:underline']));
    expect(buttonVariants({ variant: 'link' }).split(' ')).not.toContain('underline');
  });

  it('greys a disabled button with a not-allowed cursor and keeps the focus ring', () => {
    render(<Button disabled>Submit</Button>);
    const button = screen.getByRole('button', { name: 'Submit' });
    expect(button).toBeDisabled();
    expect(button).toHaveClass('disabled:bg-surface-raised', 'disabled:text-text-muted', 'disabled:cursor-not-allowed', 'focus-visible:ring-2', 'focus-visible:ring-ring');
  });

  it('lets a caller class win and renders its child with asChild', () => {
    render(
      <Button asChild variant="secondary" className="w-40">
        <a href="/plans">Plans</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Plans' });
    expect(link).toHaveClass('w-40', 'bg-surface-raised', 'h-8');
  });
});
