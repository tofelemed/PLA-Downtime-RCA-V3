import { Link } from 'react-router-dom';
import type { BrandingView } from '@/api/v2/types/administration';
import { APP_TITLE } from '@/features/ux-kit/page-layout/use-document-title';
import { BrandMark } from './brand-mark';

/**
 * The brand at the far left of the header: mark and app name (name hidden below 1024 px, so the plant name keeps its
 * room, UI review 0.2; and when `compact` over the collapsed sidebar rail), one link to the Dashboard.
 */
export function HeaderBrand({ branding, compact = false }: { branding: BrandingView | undefined; compact?: boolean }) {
  const appName = branding?.appName || APP_TITLE;
  return (
    <Link
      to="/dashboard"
      aria-label={`${appName} — go to Dashboard`}
      className="flex shrink-0 items-center gap-2 rounded-md"
    >
      <BrandMark branding={branding} />
      {!compact && <span className="hidden max-w-[10rem] truncate text-sm font-semibold text-foreground lg:block">{appName}</span>}
    </Link>
  );
}
