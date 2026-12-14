import { Button } from '@/features/ux-kit/controls/button';

/** "All versions" in the Loss accounting card head (owner 14 Dec 2026): a small grey button that opens the history dialog. */
export function AllVersionsButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" variant="secondary" onClick={onClick} data-testid="loss-versions-toggle">
      All versions
    </Button>
  );
}
