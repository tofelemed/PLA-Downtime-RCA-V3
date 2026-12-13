import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { shownNotices, type CardNoticeEntry } from '../model/card-notice';

/**
 * A card's notices as ONE "!" (owner 13 Dec 2026, round 2): a single notice keeps its own glyph; several are one glyph,
 * `card-notices`, whose hover lists each on its own short line. The glyph stays on screen, so no warning is hidden
 * (pla-sme invariant 20). Nothing when there is no notice.
 */
export function CardNotices({ notices }: { notices: readonly CardNoticeEntry[] }) {
  const shown = shownNotices(notices);
  if (shown.length === 0) return null;
  if (shown.length === 1) return <WarnGlyph text={shown[0].text} testId={shown[0].testId} />;
  return <WarnGlyph text={shown.map((notice) => notice.text)} testId="card-notices" />;
}
