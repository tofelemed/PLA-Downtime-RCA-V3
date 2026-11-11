import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { BrandingView } from '@/api/v2/types/administration';
import { contrastRatio, hslTokenOf, readableTextOn } from './brand-colors';
import { BrandMark, initialsOf } from './brand-mark';
import { useBrandAppearance } from './use-brand-appearance';

const stored = (patch: Partial<BrandingView>): BrandingView =>
  ({ appName: 'Marun Analytics', isStored: true, updatedAt: null, ...patch }) as BrandingView;

const COLOUR_VARIABLES = ['--primary', '--ring', '--primary-foreground', '--brand-secondary'];

describe('branding: name, logo and icon apply; colours come from the Traverse tokens (owner D3, 11 Nov 2026)', () => {
  afterEach(() => COLOUR_VARIABLES.forEach((name) => document.documentElement.style.removeProperty(name)));

  it('the colour helpers still read the stored values (the Admin panel shows them)', () => {
    expect(hslTokenOf('#0f172a')).toBe('222.2 47.4% 11.2%');
    expect(readableTextOn('#ffff00')).toBe('#0f172a');
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21);
  });

  it('a stored primary or secondary colour never reaches the theme; the browser icon still follows the branding', () => {
    renderHook(() => useBrandAppearance(stored({ primaryColor: '#2262e2', secondaryColor: '#ec4899', faviconUrl: 'https://cdn.test/icon.png' })));
    for (const name of COLOUR_VARIABLES) expect(document.documentElement.style.getPropertyValue(name)).toBe('');
    expect(document.head.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href).toBe('https://cdn.test/icon.png');
  });

  it('draws the logo with its size and fit inside a frame the header can hold', () => {
    render(<BrandMark branding={stored({ logoUrl: 'https://cdn.test/logo.png', logoContainerSize: 200, logoSize: 120, logoObjectFit: 'cover', primaryColor: '#1f3a8a' })} />);
    const frame = screen.getByTestId('brand-mark');
    expect(frame.style.width).toBe('48px');
    const img = frame.querySelector('img') as HTMLImageElement;
    expect(img.style.objectFit).toBe('cover');
    expect(Number.parseFloat(img.style.width)).toBeLessThanOrEqual(48);
  });

  it('the tile is drawn in the primary token with its on-colour, whatever colour is stored', () => {
    render(<BrandMark branding={stored({ logoUrl: 'https://cdn.test/broken.png', logoInitials: 'MA', primaryColor: '#ffff00', logoBackgroundOpacity: 0.2 })} />);
    const frame = screen.getByTestId('brand-mark');
    fireEvent.error(frame.querySelector('img') as HTMLImageElement);
    expect(frame).toHaveTextContent('MA');
    expect(frame).toHaveClass('bg-primary', 'text-primary-foreground');
    expect(frame.style.background).toBe('');
    expect(frame.style.color).toBe('');
    expect(initialsOf(stored({ logoInitials: '' }))).toBe('MA');
  });
});
