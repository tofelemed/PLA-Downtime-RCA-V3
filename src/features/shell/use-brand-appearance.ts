import { useEffect } from 'react';
import type { BrandingView } from '@/api/v2/types/administration';

const DEFAULT_ICON = '/favicon.svg';

/** Points the page's browser icon at `href` (one `<link rel="icon">`, created when missing). */
function setIcon(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
}

/**
 * Applies the configured branding that is not a colour: the browser icon (the configured one, else the logo,
 * else the default). Colours, branding included, come from the Traverse design system tokens (owner D3,
 * 11 Nov 2026): the stored primary and secondary colours are kept in the database but never applied.
 */
export function useBrandAppearance(branding: BrandingView | undefined): void {
  useEffect(() => {
    setIcon(branding?.faviconUrl || branding?.logoUrl || DEFAULT_ICON);
  }, [branding?.faviconUrl, branding?.logoUrl]);
}
